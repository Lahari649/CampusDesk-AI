from flask import Flask, jsonify, request
from flask_cors import CORS
import sqlite3

app = Flask(__name__)

CORS(app, resources={
    r"/api/*": {
        "origins": [
            "http://127.0.0.1:5500",
            "http://localhost:5500"
        ]
    }
})

DATABASE = "campusdesk.db"


# ======================================
# DATABASE CONNECTION
# ======================================

def get_db_connection():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection


# ======================================
# CREATE DATABASE TABLES
# ======================================

def initialize_database():

    connection = get_db_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS assignments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            date TEXT NOT NULL,
            completed INTEGER DEFAULT 0
        )
    """)

    connection.execute("""
        CREATE TABLE IF NOT EXISTS attendance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL UNIQUE,
            status TEXT NOT NULL
        )
    """)

    connection.execute("""
        CREATE TABLE IF NOT EXISTS timetable (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            subject TEXT NOT NULL,
            day TEXT NOT NULL,
            start TEXT NOT NULL,
            end TEXT NOT NULL
        )
    """)

    connection.commit()
    connection.close()


# ======================================
# HOME AND HEALTH CHECK
# ======================================

@app.route("/")
def home():
    return jsonify({
        "message": "Welcome to CampusDesk AI Backend!",
        "status": "Running successfully"
    })


@app.route("/api/health")
def health():
    return jsonify({
        "project": "CampusDesk AI",
        "backend": "Flask",
        "status": "Active"
    })


# ======================================
# ASSIGNMENT APIs
# ======================================

@app.route("/api/assignments", methods=["GET"])
def get_assignments():

    connection = get_db_connection()
    rows = connection.execute(
        "SELECT * FROM assignments ORDER BY id DESC"
    ).fetchall()
    connection.close()

    assignments = []

    for row in rows:
        assignments.append({
            "id": row["id"],
            "name": row["name"],
            "date": row["date"],
            "completed": bool(row["completed"])
        })

    return jsonify(assignments)


@app.route("/api/assignments", methods=["POST"])
def add_assignment():

    data = request.get_json(silent=True) or {}

    name = data.get("name", "").strip()
    date = data.get("date", "")

    if not name or not date:
        return jsonify({"error": "Name and date are required"}), 400

    connection = get_db_connection()

    cursor = connection.execute(
        "INSERT INTO assignments (name, date, completed) VALUES (?, ?, 0)",
        (name, date)
    )

    connection.commit()
    new_id = cursor.lastrowid
    connection.close()

    return jsonify({
        "message": "Assignment added successfully",
        "id": new_id
    }), 201


@app.route("/api/assignments/<int:assignment_id>", methods=["PUT"])
def update_assignment(assignment_id):

    data = request.get_json(silent=True) or {}
    completed = data.get("completed")

    if not isinstance(completed, bool):
        return jsonify({"error": "A boolean completed value is required"}), 400

    connection = get_db_connection()

    cursor = connection.execute(
        "UPDATE assignments SET completed = ? WHERE id = ?",
        (int(completed), assignment_id)
    )

    connection.commit()
    updated = cursor.rowcount
    connection.close()

    if updated == 0:
        return jsonify({"error": "Assignment not found"}), 404

    return jsonify({"message": "Assignment updated successfully"})


@app.route("/api/assignments/<int:assignment_id>", methods=["DELETE"])
def delete_assignment(assignment_id):

    connection = get_db_connection()

    cursor = connection.execute(
        "DELETE FROM assignments WHERE id = ?",
        (assignment_id,)
    )

    connection.commit()
    deleted = cursor.rowcount
    connection.close()

    if deleted == 0:
        return jsonify({"error": "Assignment not found"}), 404

    return jsonify({"message": "Assignment deleted successfully"})


# ======================================
# ATTENDANCE APIs
# ======================================

@app.route("/api/attendance", methods=["GET"])
def get_attendance():

    connection = get_db_connection()

    rows = connection.execute(
        "SELECT * FROM attendance ORDER BY date DESC"
    ).fetchall()

    connection.close()

    records = [
        {
            "id": row["id"],
            "date": row["date"],
            "status": row["status"]
        }
        for row in rows
    ]

    return jsonify(records)


@app.route("/api/attendance", methods=["POST"])
def add_attendance():

    data = request.get_json(silent=True) or {}

    date = data.get("date", "")
    status = data.get("status", "")

    if not date or status not in ["Present", "Absent"]:
        return jsonify({"error": "Valid date and status are required"}), 400

    connection = get_db_connection()

    try:
        cursor = connection.execute(
            "INSERT INTO attendance (date, status) VALUES (?, ?)",
            (date, status)
        )

        connection.commit()
        new_id = cursor.lastrowid

    except sqlite3.IntegrityError:
        connection.close()
        return jsonify({"error": "Attendance already exists for this date"}), 409

    connection.close()

    return jsonify({
        "message": "Attendance added successfully",
        "id": new_id
    }), 201


@app.route("/api/attendance/<int:record_id>", methods=["DELETE"])
def delete_attendance(record_id):

    connection = get_db_connection()

    cursor = connection.execute(
        "DELETE FROM attendance WHERE id = ?",
        (record_id,)
    )

    connection.commit()
    deleted = cursor.rowcount
    connection.close()

    if deleted == 0:
        return jsonify({"error": "Attendance record not found"}), 404

    return jsonify({"message": "Attendance deleted successfully"})


# ======================================
# TIMETABLE APIs
# ======================================

@app.route("/api/timetable", methods=["GET"])
def get_timetable():

    connection = get_db_connection()

    rows = connection.execute(
        "SELECT * FROM timetable ORDER BY id DESC"
    ).fetchall()

    connection.close()

    classes = [
        {
            "id": row["id"],
            "subject": row["subject"],
            "day": row["day"],
            "start": row["start"],
            "end": row["end"]
        }
        for row in rows
    ]

    return jsonify(classes)


@app.route("/api/timetable", methods=["POST"])
def add_class():

    data = request.get_json(silent=True) or {}

    subject = data.get("subject", "").strip()
    day = data.get("day", "")
    start = data.get("start", "")
    end = data.get("end", "")

    valid_days = [
        "Monday", "Tuesday", "Wednesday", "Thursday",
        "Friday", "Saturday", "Sunday"
    ]

    if (
        not subject or
        day not in valid_days or
        not start or
        not end or
        end <= start
    ):
        return jsonify({"error": "Valid timetable details are required"}), 400

    connection = get_db_connection()

    cursor = connection.execute(
        """INSERT INTO timetable (subject, day, start, end)
           VALUES (?, ?, ?, ?)""",
        (subject, day, start, end)
    )

    connection.commit()
    new_id = cursor.lastrowid
    connection.close()

    return jsonify({
        "message": "Class added successfully",
        "id": new_id
    }), 201


@app.route("/api/timetable/<int:class_id>", methods=["DELETE"])
def delete_class(class_id):

    connection = get_db_connection()

    cursor = connection.execute(
        "DELETE FROM timetable WHERE id = ?",
        (class_id,)
    )

    connection.commit()
    deleted = cursor.rowcount
    connection.close()

    if deleted == 0:
        return jsonify({"error": "Class not found"}), 404

    return jsonify({"message": "Class deleted successfully"})


# ======================================
# START APPLICATION
# ======================================

initialize_database()

if __name__ == "__main__":
    app.run(
        debug=True,
        host="127.0.0.1",
        port=5000
    )

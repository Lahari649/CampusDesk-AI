// ======================================
// CAMPUSDESK AI
// COMPLETE JAVASCRIPT - DAY 16
// FLASK + SQLITE DATABASE INTEGRATION
// ======================================

const API_URL = "http://127.0.0.1:5000/api";

// ======================================
// LOCAL STORAGE BACKUP
// ======================================

function getLocalData(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || [];
    } catch (error) {
        console.error("Local storage error:", error);
        return [];
    }
}

let assignments = getLocalData("campusAssignments");
let attendanceRecords = getLocalData("campusAttendance");
let timetable = getLocalData("campusTimetable");

let currentFilter = "all";
let backendConnected = false;


// ======================================
// API HELPER
// ======================================

async function apiRequest(endpoint, method = "GET", body = null) {

    const options = {
        method: method,
        headers: {
            "Content-Type": "application/json"
        }
    };

    if (body !== null) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(API_URL + endpoint, options);

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Something went wrong!");
    }

    return data;
}


// ======================================
// BACKEND CONNECTION STATUS
// ======================================

async function checkBackendConnection() {

    let statusBox = document.getElementById("backendConnectionStatus");

    if (!statusBox) {

        statusBox = document.createElement("div");
        statusBox.id = "backendConnectionStatus";

        statusBox.style.position = "fixed";
        statusBox.style.bottom = "15px";
        statusBox.style.right = "15px";
        statusBox.style.padding = "12px 18px";
        statusBox.style.borderRadius = "8px";
        statusBox.style.fontWeight = "bold";
        statusBox.style.fontSize = "14px";
        statusBox.style.zIndex = "9999";
        statusBox.style.boxShadow = "0 2px 8px rgba(0,0,0,0.2)";

        document.body.appendChild(statusBox);
    }

    statusBox.textContent = "Checking backend...";
    statusBox.style.backgroundColor = "#fef3c7";
    statusBox.style.color = "#92400e";

    try {

        const data = await apiRequest("/health");

        if (data.status !== "Active") {
            throw new Error("Backend is not active");
        }

        backendConnected = true;

        statusBox.textContent = "Backend Connected";
        statusBox.style.backgroundColor = "#dcfce7";
        statusBox.style.color = "#166534";

        console.log("CampusDesk AI backend connected!");

    } catch (error) {

        backendConnected = false;

        statusBox.textContent = "Backend Disconnected";
        statusBox.style.backgroundColor = "#fee2e2";
        statusBox.style.color = "#991b1b";

        console.error("Backend connection failed:", error);
    }
}


// ======================================
// SAVE LOCAL BACKUP
// ======================================

function saveAssignments() {

    localStorage.setItem(
        "campusAssignments",
        JSON.stringify(assignments)
    );
}

function saveAttendance() {

    localStorage.setItem(
        "campusAttendance",
        JSON.stringify(attendanceRecords)
    );
}

function saveTimetable() {

    localStorage.setItem(
        "campusTimetable",
        JSON.stringify(timetable)
    );
}


// ======================================
// ONE-TIME LOCAL STORAGE MIGRATION
// ======================================

async function migrateAssignments() {

    const key = "campusAssignmentsMigrated";

    if (localStorage.getItem(key) === "yes") return;

    const serverData = await apiRequest("/assignments");

    if (serverData.length === 0 && assignments.length > 0) {

        console.log("Migrating old assignments...");

        for (const item of assignments) {

            await apiRequest("/assignments", "POST", {
                name: item.name,
                date: item.date
            });

            if (item.completed) {

                const updatedData = await apiRequest("/assignments");

                const newItem = updatedData.find(
                    record =>
                        record.name === item.name &&
                        record.date === item.date &&
                        !record.completed
                );

                if (newItem) {
                    await apiRequest(
                        "/assignments/" + newItem.id,
                        "PUT",
                        { completed: true }
                    );
                }
            }
        }
    }

    localStorage.setItem(key, "yes");
}


async function migrateAttendance() {

    const key = "campusAttendanceMigrated";

    if (localStorage.getItem(key) === "yes") return;

    const serverData = await apiRequest("/attendance");

    if (serverData.length === 0 && attendanceRecords.length > 0) {

        console.log("Migrating old attendance...");

        for (const record of attendanceRecords) {

            await apiRequest("/attendance", "POST", {
                date: record.date,
                status: record.status
            });
        }
    }

    localStorage.setItem(key, "yes");
}


async function migrateTimetable() {

    const key = "campusTimetableMigrated";

    if (localStorage.getItem(key) === "yes") return;

    const serverData = await apiRequest("/timetable");

    if (serverData.length === 0 && timetable.length > 0) {

        console.log("Migrating old timetable...");

        for (const item of timetable) {

            await apiRequest("/timetable", "POST", {
                subject: item.subject,
                day: item.day,
                start: item.start,
                end: item.end
            });
        }
    }

    localStorage.setItem(key, "yes");
}


// ======================================
// LOAD DATA FROM SQLITE
// ======================================

async function loadAllData() {

    try {

        await checkBackendConnection();

        if (!backendConnected) {
            throw new Error("Backend is not connected.");
        }

        // Import old browser data if necessary.
        await migrateAssignments();
        await migrateAttendance();
        await migrateTimetable();

        // Fetch latest database records.
        assignments = await apiRequest("/assignments");
        attendanceRecords = await apiRequest("/attendance");
        timetable = await apiRequest("/timetable");

        // Keep a local backup.
        saveAssignments();
        saveAttendance();
        saveTimetable();

        displayAssignments();
        displayAttendance();
        displayTimetable();
        updateDashboard();

        console.log("All data loaded from SQLite!");

    } catch (error) {

        console.error("Database loading failed:", error);

        alert(
            "Could not load database data. " +
            "Please make sure the Flask backend is running."
        );
    }
}


// ======================================
// MODULE 1: ASSIGNMENT MANAGER
// ======================================

function displayAssignments() {

    const list = document.getElementById("assignmentList");

    if (!list) return;

    list.innerHTML = "";

    const searchInput = document.getElementById("assignmentSearch");

    const searchText = searchInput
        ? searchInput.value.toLowerCase().trim()
        : "";

    const filteredAssignments = assignments.filter(function(assignment) {

        let matchesFilter = true;

        if (currentFilter === "pending") {
            matchesFilter = !assignment.completed;
        }

        if (currentFilter === "completed") {
            matchesFilter = assignment.completed;
        }

        const matchesSearch = assignment.name
            .toLowerCase()
            .includes(searchText);

        return matchesFilter && matchesSearch;
    });


    filteredAssignments.forEach(function(assignment) {

        const item = document.createElement("li");

        const text = document.createElement("span");

        text.textContent =
            assignment.name + " - Due: " + assignment.date;

        if (assignment.completed) {
            text.style.textDecoration = "line-through";
        }

        item.appendChild(text);


        // Complete button
        const completeButton = document.createElement("button");

        completeButton.textContent =
            assignment.completed ? "Done!" : "Completed";

        completeButton.disabled = assignment.completed;

        completeButton.onclick = async function() {

            try {

                await apiRequest(
                    "/assignments/" + assignment.id,
                    "PUT",
                    { completed: true }
                );

                assignments = await apiRequest("/assignments");

                saveAssignments();
                displayAssignments();
                updateDashboard();

            } catch (error) {
                alert("Could not update assignment: " + error.message);
            }
        };

        item.appendChild(completeButton);


        // Delete button
        const deleteButton = document.createElement("button");

        deleteButton.textContent = "Delete";

        deleteButton.onclick = async function() {

            try {

                await apiRequest(
                    "/assignments/" + assignment.id,
                    "DELETE"
                );

                assignments = await apiRequest("/assignments");

                saveAssignments();
                displayAssignments();
                updateDashboard();

            } catch (error) {
                alert("Could not delete assignment: " + error.message);
            }
        };

        item.appendChild(deleteButton);

        list.appendChild(item);
    });


    if (filteredAssignments.length === 0) {

        const emptyMessage = document.createElement("li");

        emptyMessage.textContent = "No assignments found.";

        list.appendChild(emptyMessage);
    }
}


// Change assignment filter
function filterAssignments(filter) {

    currentFilter = filter;

    displayAssignments();
}


// Add assignment
async function addAssignment() {

    const name = document.getElementById("assignmentName").value.trim();

    const date = document.getElementById("dueDate").value;

    if (name === "" || date === "") {
        alert("Please enter assignment name and due date!");
        return;
    }

    try {

        await apiRequest("/assignments", "POST", {
            name: name,
            date: date
        });

        assignments = await apiRequest("/assignments");

        saveAssignments();
        displayAssignments();
        updateDashboard();

        document.getElementById("assignmentName").value = "";
        document.getElementById("dueDate").value = "";

    } catch (error) {

        alert("Could not add assignment: " + error.message);
    }
}


// ======================================
// MODULE 2: ATTENDANCE MANAGER
// ======================================

function displayAttendance() {

    const list = document.getElementById("attendanceList");

    const percentageText = document.getElementById("attendancePercentage");

    if (!list || !percentageText) return;

    list.innerHTML = "";

    let present = 0;

    const total = attendanceRecords.length;

    attendanceRecords.forEach(function(record) {

        const item = document.createElement("li");

        item.textContent = record.date + " - " + record.status;

        list.appendChild(item);

        if (record.status === "Present") {
            present++;
        }
    });

    const percentage = total > 0
        ? (present / total) * 100
        : 0;

    percentageText.textContent =
        "Attendance: " + percentage.toFixed(1) + "%";
}


// Mark attendance
async function markAttendance() {

    const date = document.getElementById("attendanceDate").value;

    const status = document.getElementById("attendanceStatus").value;

    if (date === "") {
        alert("Please select a date!");
        return;
    }

    const existing = attendanceRecords.find(
        record => record.date === date
    );

    if (existing) {
        alert("Attendance already marked for this date!");
        return;
    }

    try {

        await apiRequest("/attendance", "POST", {
            date: date,
            status: status
        });

        attendanceRecords = await apiRequest("/attendance");

        saveAttendance();
        displayAttendance();
        updateDashboard();

    } catch (error) {

        alert("Could not save attendance: " + error.message);
    }
}


// ======================================
// MODULE 3: TIMETABLE MANAGER
// ======================================

function displayTimetable() {

    const list = document.getElementById("timetableList");

    if (!list) return;

    list.innerHTML = "";

    const days = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday"
    ];

    days.forEach(function(day) {

        const dayClasses = timetable.filter(function(classItem) {
            return classItem.day === day;
        });

        const dayCard = document.createElement("li");

        dayCard.className = "timetable-day-card";

        const heading = document.createElement("h3");

        heading.textContent = day;

        dayCard.appendChild(heading);

        if (dayClasses.length === 0) {

            const empty = document.createElement("p");

            empty.textContent = "No classes scheduled";

            dayCard.appendChild(empty);
        }

        dayClasses.forEach(function(classItem) {

            const item = document.createElement("div");

            item.className = "timetable-class";

            const details = document.createElement("span");

            details.textContent =
                classItem.subject + " | " +
                classItem.start + " - " +
                classItem.end;

            item.appendChild(details);


            // Delete button
            const deleteButton = document.createElement("button");

            deleteButton.textContent = "Delete";

            deleteButton.onclick = async function() {

                try {

                    await apiRequest(
                        "/timetable/" + classItem.id,
                        "DELETE"
                    );

                    timetable = await apiRequest("/timetable");

                    saveTimetable();
                    displayTimetable();
                    updateDashboard();

                } catch (error) {

                    alert("Could not delete class: " + error.message);
                }
            };

            item.appendChild(deleteButton);

            dayCard.appendChild(item);
        });

        list.appendChild(dayCard);
    });
}


// Add class
async function addClass() {

    const subject = document.getElementById("subjectName").value.trim();

    const day = document.getElementById("classDay").value;

    const start = document.getElementById("startTime").value;

    const end = document.getElementById("endTime").value;

    if (
        subject === "" ||
        day === "" ||
        start === "" ||
        end === ""
    ) {
        alert("Please fill in all timetable details!");
        return;
    }

    if (end <= start) {
        alert("End time must be later than start time!");
        return;
    }

    try {

        await apiRequest("/timetable", "POST", {
            subject: subject,
            day: day,
            start: start,
            end: end
        });

        timetable = await apiRequest("/timetable");

        saveTimetable();
        displayTimetable();
        updateDashboard();

        document.getElementById("subjectName").value = "";
        document.getElementById("classDay").value = "";
        document.getElementById("startTime").value = "";
        document.getElementById("endTime").value = "";

    } catch (error) {

        alert("Could not add class: " + error.message);
    }
}


// ======================================
// MODULE 4: LIVE DASHBOARD STATISTICS
// ======================================

function updateDashboard() {

    const totalAssignmentCount = assignments.length;

    const completedAssignmentCount = assignments.filter(
        assignment => assignment.completed
    ).length;

    const pendingCount =
        totalAssignmentCount - completedAssignmentCount;

    const presentCount = attendanceRecords.filter(
        record => record.status === "Present"
    ).length;

    const attendancePercentage = attendanceRecords.length > 0
        ? (presentCount / attendanceRecords.length) * 100
        : 0;

    const totalClassCount = timetable.length;


    const totalElement = document.getElementById("totalAssignments");

    const pendingElement = document.getElementById("completedAssignments");

    const attendanceElement = document.getElementById("dashboardAttendance");

    const classesElement = document.getElementById("totalClasses");

    if (totalElement) {
        totalElement.textContent = totalAssignmentCount;
    }

    if (pendingElement) {
        pendingElement.textContent = pendingCount;
    }

    if (attendanceElement) {
        attendanceElement.textContent =
            attendancePercentage.toFixed(1) + "%";
    }

    if (classesElement) {
        classesElement.textContent = totalClassCount;
    }


    // Assignment progress tracker
    const progress = totalAssignmentCount > 0
        ? (completedAssignmentCount / totalAssignmentCount) * 100
        : 0;

    const progressText = document.getElementById("progressText");

    const progressFill = document.getElementById("progressFill");

    if (progressText) {
        progressText.textContent =
            progress.toFixed(0) + "% Completed";
    }

    if (progressFill) {
        progressFill.style.width = progress + "%";
    }
}


// ======================================
// PAGE INITIALIZATION
// ======================================

document.addEventListener("DOMContentLoaded", function() {

    // Show current local backup immediately.
    displayAssignments();
    displayAttendance();
    displayTimetable();
    updateDashboard();

    // Load and synchronize database records.
    loadAllData();

});


// ======================================
// END OF CAMPUSDESK AI JAVASCRIPT
// ======================================

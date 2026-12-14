
// ==========================================
// NEXAID - MAIN JAVASCRIPT
// FRONTEND DEMO VERSION
// ==========================================

// STORAGE KEYS
const USERS_KEY = "nexaIDUsers";
const SESSION_KEY = "nexaIDCurrentUser";
const ASSETS_KEY = "nexaIDAssets";
const REQUESTS_KEY = "nexaIDRequests";
const AUDIT_KEY = "nexaIDAudit";

// ==========================================
// 1. GENERAL STORAGE FUNCTIONS
// ==========================================

function getData(key) {
    try {
        const data = JSON.parse(localStorage.getItem(key));
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}

function saveData(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

function getCurrentUser() {
    try {
        return JSON.parse(sessionStorage.getItem(SESSION_KEY));
    } catch {
        return null;
    }
}

// ==========================================
// 2. PASSWORD HASHING
// ==========================================

async function hashPassword(password, salt) {
    const data = new TextEncoder().encode(password + salt);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);

    return Array.from(new Uint8Array(hashBuffer))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

function generateSalt() {
    return crypto.randomUUID();
}

// ==========================================
// 3. DID GENERATION
// ==========================================

function generateDID() {
    return "did:nexa:" + crypto.randomUUID();
}

// ==========================================
// 4. AUDIT LOG
// ==========================================

function addAuditLog(action, details) {
    const logs = getData(AUDIT_KEY);
    const user = getCurrentUser();

    logs.unshift({
        id: crypto.randomUUID(),
        action,
        details,
        performedBy: user ? user.name : "System",
        role: user ? user.role : "System",
        date: new Date().toLocaleString()
    });

    saveData(AUDIT_KEY, logs);
}

// ==========================================
// 5. PASSWORD VISIBILITY
// ==========================================

const togglePassword = document.getElementById("togglePassword");
const loginPassword = document.getElementById("loginPassword");

if (togglePassword && loginPassword) {
    togglePassword.addEventListener("click", function () {
        loginPassword.type =
            loginPassword.type === "password" ? "text" : "password";
    });
}

// ==========================================
// 6. REGISTRATION
// ==========================================

const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const name = document.getElementById("fullName")?.value.trim();
        const email = document.getElementById("registerEmail")?.value.trim().toLowerCase();
        const username = document.getElementById("registerUsername")?.value.trim();
        const password = document.getElementById("registerPassword")?.value;
        const confirmPassword = document.getElementById("confirmPassword")?.value;
        const role = document.getElementById("registerRole")?.value;

        if (!name || !email || !username || !password || !confirmPassword || !role) {
            alert("Please fill in all required fields.");
            return;
        }

        if (password.length < 8) {
            alert("Password must contain at least 8 characters.");
            return;
        }

        if (password !== confirmPassword) {
            alert("Passwords do not match.");
            return;
        }

        if (!["Admin", "Manager", "Auditor", "User"].includes(role)) {
            alert("Invalid role selected.");
            return;
        }

        if (role === "Admin") {
            alert("Admin accounts must be created through the controlled initial setup.");
            return;
        }

        const users = getData(USERS_KEY);

        const exists = users.some(user =>
            user.email?.toLowerCase() === email ||
            user.username?.toLowerCase() === username.toLowerCase()
        );

        if (exists) {
            alert("Email or username already registered.");
            return;
        }

        const salt = generateSalt();
        const passwordHash = await hashPassword(password, salt);

        const newUser = {
            id: crypto.randomUUID(),
            name,
            email,
            username,
            passwordHash,
            salt,
            role,
            did: generateDID(),
            permissions: [],
            createdAt: new Date().toISOString()
        };

        users.push(newUser);
        saveData(USERS_KEY, users);

        addAuditLog("User Registration", `${name} registered as ${role}`);

        alert("Registration successful! You can now log in.");
        registerForm.reset();
    });
}

// ==========================================
// 7. LOGIN
// ==========================================

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const emailOrUsername =
            document.getElementById("loginEmail")?.value.trim().toLowerCase();

        const password = document.getElementById("loginPassword")?.value;

        const selectedRole =
            document.querySelector('input[name="userRole"]:checked')?.value;

        if (!emailOrUsername || !password || !selectedRole) {
            alert("Please enter your login details and select a role.");
            return;
        }

        const users = getData(USERS_KEY);

        const user = users.find(item =>
            item.email?.toLowerCase() === emailOrUsername ||
            item.username?.toLowerCase() === emailOrUsername
        );

        if (!user) {
            alert("Account not found. Please register first.");
            return;
        }

        if (user.role !== selectedRole) {
            alert("The selected role does not match this account.");
            return;
        }

        const enteredHash = await hashPassword(password, user.salt);

        if (enteredHash !== user.passwordHash) {
            alert("Incorrect password.");
            return;
        }

        const sessionUser = {
            id: user.id,
            name: user.name,
            email: user.email,
            username: user.username,
            role: user.role,
            did: user.did,
            permissions: user.permissions || []
        };

        sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));

        const rememberMeCheckbox = document.getElementById("rememberMe");

        if (rememberMeCheckbox?.checked) {
            localStorage.setItem("nexaIDRememberedUser", emailOrUsername);
        } else {
            localStorage.removeItem("nexaIDRememberedUser");
        }

        addAuditLog("Login", `${user.name} logged in`);

        window.location.href = "dashboard.html";
    });
}

// ==========================================
// 8. REMEMBER ME
// ==========================================

const rememberedUser = localStorage.getItem("nexaIDRememberedUser");
const loginEmail = document.getElementById("loginEmail");
const rememberMe = document.getElementById("rememberMe");

if (rememberedUser && loginEmail && rememberMe) {
    loginEmail.value = rememberedUser;
    rememberMe.checked = true;
}

// ==========================================
// 9. DASHBOARD USER INFORMATION
// ==========================================

function updateUserDashboardProfile() {
    const user = getCurrentUser();

    if (!user) return;

    const profileFields = {
        dashboardUserName: user.name,
        dashboardUserRole: user.role,
        topbarUserName: user.name,
        topbarUserRole: user.role + " Account",
        identityName: user.name,
        identityEmail: user.email,
        identityNameDisplay: user.name,
        identityEmailDisplay: user.email,
        welcomeUserName: user.name,
        settingsUserName: user.name,
        settingsUserEmail: user.email,
        settingsUserRole: user.role
    };

    Object.entries(profileFields).forEach(([id, value]) => {
        const element = document.getElementById(id);

        if (element) element.textContent = value || "";
    });

    const didElement = document.getElementById("userDID");

    if (didElement) {
        didElement.textContent = user.did || "DID unavailable";
    }
}

// ==========================================
// 10. ROLE-BASED VISIBILITY
// ==========================================

function applyRolePermissions(user) {
    document.querySelectorAll(".admin-only").forEach(element => {
        element.style.display = user.role === "Admin" ? "" : "none";
    });

    document.querySelectorAll(".manager-only").forEach(element => {
        element.style.display = user.role === "Manager" ? "" : "none";
    });

    document.querySelectorAll(".auditor-only").forEach(element => {
        element.style.display =
            user.role === "Admin" || user.role === "Auditor" ? "" : "none";
    });

    document.querySelectorAll(".admin-auditor-only").forEach(element => {
        element.style.display =
            user.role === "Admin" || user.role === "Auditor" ? "" : "none";
    });

    document.querySelectorAll(".user-only").forEach(element => {
        element.style.display = user.role === "User" ? "" : "none";
    });
}

// ==========================================
// 11. DASHBOARD INITIALIZATION
// ==========================================

if (window.location.pathname.endsWith("dashboard.html")) {
    const currentUser = getCurrentUser();

    if (!currentUser) {
        window.location.href = "nexa.html";
    } else {
        updateUserDashboardProfile();
        applyRolePermissions(currentUser);

        updateDashboardCounts();
        displayAssets();
        displayRequests();
        displayAuditLogs();
        displayAccounts();
        displayRoles();
        populateAssetAssignees();
        if (currentUser.role === "Auditor") {
            displayAuditorReports();
        }
    }
}

// ==========================================
// 12. COPY DID
// ==========================================

const copyDIDButton = document.getElementById("copyDIDButton");

if (copyDIDButton) {
    copyDIDButton.addEventListener("click", async function () {
        const did = document.getElementById("userDID")?.textContent;

        if (!did) return;

        try {
            await navigator.clipboard.writeText(did);
            alert("DID copied successfully!");
        } catch {
            alert("Unable to copy DID. Please copy it manually.");
        }
    });
}

// ==========================================
// 13. DIGITAL ASSETS
// ==========================================

function getUserAssets() {
    const user = getCurrentUser();

    if (!user) return [];

    const assets = getData(ASSETS_KEY);

    if (user.role === "Admin" || user.role === "Manager") {
        return assets;
    }

    if (user.role === "Auditor") {
        return assets;
    }

    return assets.filter(asset =>
        asset.assignedToId === user.id ||
        asset.ownerId === user.id
    );
}

function populateAssetAssignees() {
    const select = document.getElementById("assetAssignee");

    if (!select) return;

    const user = getCurrentUser();

    if (!user || user.role !== "Admin") return;

    const users = getData(USERS_KEY);

    select.innerHTML = "";

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = "Select a registered user";
    select.appendChild(defaultOption);

    const eligibleUsers = users.filter(account =>
        account.role !== "Admin"
    );

    eligibleUsers.forEach(account => {
        const option = document.createElement("option");

        option.value = account.id;
        option.textContent =
            `${account.name} (${account.role})`;

        select.appendChild(option);
    });

    if (eligibleUsers.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "No registered users available";
        option.disabled = true;
        select.appendChild(option);
    }
}

const assetModal = document.getElementById("assetModal");

if (assetModal) {
    assetModal.addEventListener("show.bs.modal", function () {
        populateAssetAssignees();
    });
}

const addAssetButton = document.getElementById("addAssetButton");
const assetForm = document.getElementById("assetForm");

if (addAssetButton) {
    const user = getCurrentUser();

    if (!user || user.role !== "Admin") {
        addAssetButton.style.display = "none";
    }
}

if (assetForm) {
    assetForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const admin = getCurrentUser();

        if (!admin || admin.role !== "Admin") {
            alert("Only Admin can mint and assign digital assets.");
            return;
        }

        const name = document.getElementById("assetName")?.value.trim();
        const type = document.getElementById("assetType")?.value;
        const assigneeId = document.getElementById("assetAssignee")?.value;

        if (!name || !type || !assigneeId) {
            alert("Please enter the asset details and select a user.");
            return;
        }

        const users = getData(USERS_KEY);

        const assignee = users.find(account =>
            account.id === assigneeId && account.role !== "Admin"
        );

        if (!assignee) {
            alert("The selected account could not be found.");
            populateAssetAssignees();
            return;
        }

        const assets = getData(ASSETS_KEY);

        const duplicate = assets.some(asset =>
            asset.name?.toLowerCase() === name.toLowerCase() &&
            asset.assignedToId === assignee.id
        );

        if (duplicate) {
            alert("This user already has an asset with that name.");
            return;
        }

        const newAsset = {
            id: crypto.randomUUID(),
            name,
            type,
            ownerId: assignee.id,
            ownerDID: assignee.did,
            assignedToId: assignee.id,
            assignedToName: assignee.name,
            assignedToDID: assignee.did,
            createdById: admin.id,
            createdByName: admin.name,
            createdAt: new Date().toLocaleString()
        };

        assets.push(newAsset);
        saveData(ASSETS_KEY, assets);

        addAuditLog(
            "Asset Minted and Assigned",
            `"${name}" was assigned to ${assignee.name}`
        );

        assetForm.reset();

        if (assetModal && window.bootstrap) {
            bootstrap.Modal.getOrCreateInstance(assetModal).hide();
        }

        displayAssets();
        updateDashboardCounts();

        alert(`Asset successfully assigned to ${assignee.name}!`);
    });
}

function displayAssets() {
    const assetList = document.getElementById("assetList");
    const emptyState = document.getElementById("assetEmptyState");

    if (!assetList) return;

    const user = getCurrentUser();
    if (!user) return;

    const assets = getUserAssets();

    assetList.innerHTML = "";

    if (assets.length === 0) {
        if (emptyState) emptyState.style.display = "block";
        return;
    }

    if (emptyState) emptyState.style.display = "none";

    assets.forEach(asset => {
        const card = document.createElement("div");
        card.className = "asset-card";

        const heading = document.createElement("h5");
        heading.textContent = asset.name;

        const type = document.createElement("p");
        type.textContent = "Type: " + asset.type;

        const assigned = document.createElement("p");
        assigned.textContent =
            "Assigned to: " +
            (asset.assignedToName || asset.assignedToId || "Not available");

        const did = document.createElement("p");
        did.textContent =
            "Assigned DID: " +
            (asset.assignedToDID || asset.ownerDID || "Not available");

        const created = document.createElement("p");
        created.textContent =
            "Created by: " + (asset.createdByName || "Not available");

        card.append(heading, type, assigned, did, created);
        assetList.appendChild(card);
    });
}

// ==========================================
// 14. ACCESS REQUESTS
// ==========================================

function createAccessRequest(assetId, requestedPermission) {
    const user = getCurrentUser();

    if (!user || user.role !== "User") {
        alert("Only User accounts can submit access requests.");
        return false;
    }

    const assets = getData(ASSETS_KEY);
    const selectedAsset = assets.find(asset => asset.id === assetId);

    if (!selectedAsset) {
        alert("The selected asset could not be found.");
        return false;
    }

    if (
        selectedAsset.ownerId === user.id ||
        selectedAsset.assignedToId === user.id
    ) {
        alert("You already have this asset assigned to you.");
        return false;
    }

    const requests = getData(REQUESTS_KEY);

    const alreadyRequested = requests.some(request =>
        request.requesterId === user.id &&
        request.assetId === assetId &&
        request.status === "Pending"
    );

    if (alreadyRequested) {
        alert("You already have a pending request for this asset.");
        return false;
    }

    requests.push({
        id: crypto.randomUUID(),
        requesterId: user.id,
        requesterName: user.name,
        requesterRole: user.role,
        assetId,
        assetName: selectedAsset.name,
        requestedPermission,
        status: "Pending",
        createdAt: new Date().toLocaleString()
    });

    saveData(REQUESTS_KEY, requests);

    addAuditLog(
        "Access Request",
        `Access requested for asset "${selectedAsset.name}"`
    );

    displayRequests();
    updateDashboardCounts();

    return true;
}

function populateRequestAssets() {
    const user = getCurrentUser();
    const assetSelect = document.getElementById("requestAssetId");

    if (!user || !assetSelect) return;

    assetSelect.innerHTML = "";

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = "Select an asset";
    assetSelect.appendChild(defaultOption);

    const assets = getData(ASSETS_KEY).filter(asset =>
        asset.ownerId !== user.id &&
        asset.assignedToId !== user.id
    );

    assets.forEach(asset => {
        const option = document.createElement("option");
        option.value = asset.id;
        option.textContent = asset.name;
        assetSelect.appendChild(option);
    });

    if (assets.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "No other assets available";
        option.disabled = true;
        assetSelect.appendChild(option);
    }
}

const requestForm = document.getElementById("requestAccessForm");
const requestModal = document.getElementById("requestModal");

if (requestModal) {
    requestModal.addEventListener("show.bs.modal", function () {
        populateRequestAssets();
    });
}

if (requestForm) {
    requestForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const assetId = document.getElementById("requestAssetId")?.value;
        const permission =
            document.getElementById("requestedPermission")?.value;

        if (!assetId || !permission) {
            alert("Please select an asset and permission.");
            return;
        }

        if (createAccessRequest(assetId, permission)) {
            requestForm.reset();

            if (requestModal && window.bootstrap) {
                bootstrap.Modal.getOrCreateInstance(requestModal).hide();
            }

            alert("Your access request has been submitted.");
        }
    });
}

function displayRequests() {
    const requestList = document.getElementById("requestList");
    const emptyState = document.getElementById("requestEmptyState");

    if (!requestList) return;

    const user = getCurrentUser();
    if (!user) return;

    const requests = getData(REQUESTS_KEY).filter(request =>
        user.role === "Admin" || request.requesterId === user.id
    );

    requestList.innerHTML = "";

    if (requests.length === 0) {
        if (emptyState) emptyState.style.display = "block";
        return;
    }

    if (emptyState) emptyState.style.display = "none";

    requests.forEach(request => {
        const item = document.createElement("div");
        item.className = "request-card";

        const info = document.createElement("p");
        info.textContent =
            `${request.requesterName} — ${request.assetName || request.assetId} — ` +
            `${request.requestedPermission} — ${request.status}`;

        item.appendChild(info);

        if (user.role === "Admin" && request.status === "Pending") {
            const approveButton = document.createElement("button");
            approveButton.type = "button";
            approveButton.textContent = "Approve";
            approveButton.className = "btn btn-success btn-sm";

            approveButton.addEventListener("click", () => {
                updateRequestStatus(request.id, "Approved");
            });

            const rejectButton = document.createElement("button");
            rejectButton.type = "button";
            rejectButton.textContent = "Reject";
            rejectButton.className = "btn btn-danger btn-sm ms-2";

            rejectButton.addEventListener("click", () => {
                updateRequestStatus(request.id, "Rejected");
            });

            item.append(approveButton, rejectButton);
        }

        requestList.appendChild(item);
    });
}

function updateRequestStatus(requestId, status) {
    const user = getCurrentUser();

    if (!user || user.role !== "Admin") {
        alert("Only Admin can approve or reject requests.");
        return;
    }

    const requests = getData(REQUESTS_KEY);
    const request = requests.find(item => item.id === requestId);

    if (!request || request.status !== "Pending") return;

    request.status = status;
    request.reviewedAt = new Date().toLocaleString();

    saveData(REQUESTS_KEY, requests);

    addAuditLog(
        "Request " + status,
        `Request ${requestId} was ${status}`
    );

    displayRequests();
    updateDashboardCounts();
}

// ==========================================
// 15. AUDIT LOG DISPLAY
// ==========================================

function displayAuditLogs() {
    const auditList = document.getElementById("auditList");
    const emptyState = document.getElementById("auditEmptyState");

    if (!auditList) return;

    const user = getCurrentUser();
    if (!user) return;

    if (user.role !== "Admin" && user.role !== "Auditor") {
        auditList.innerHTML = "";
        if (emptyState) emptyState.style.display = "none";
        return;
    }

    const logs = getData(AUDIT_KEY);

    auditList.innerHTML = "";

    if (logs.length === 0) {
        if (emptyState) emptyState.style.display = "block";
        return;
    }

    if (emptyState) emptyState.style.display = "none";

    logs.forEach(log => {
        const item = document.createElement("div");
        item.className = "audit-item";

        const details = document.createElement("p");

        details.textContent =
            `${log.action} | ${log.details} | ${log.performedBy} (${log.role}) | ${log.date}`;

        item.appendChild(details);
        auditList.appendChild(item);
    });
}

// ==========================================
// 16. ADMIN ACCOUNT MANAGEMENT
// ==========================================

function displayAccounts(searchText = "") {
    const tableBody = document.getElementById("accountTableBody");

    if (!tableBody) return;

    const admin = getCurrentUser();

    if (!admin || admin.role !== "Admin") {
        tableBody.innerHTML = "";
        return;
    }

    const search = searchText.toLowerCase();

    const users = getData(USERS_KEY).filter(user =>
        (user.name || "").toLowerCase().includes(search) ||
        (user.email || "").toLowerCase().includes(search) ||
        (user.username || "").toLowerCase().includes(search)
    );

    tableBody.innerHTML = "";

    if (users.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 4;
        cell.className = "text-center";
        cell.textContent = "No registered accounts found.";

        row.appendChild(cell);
        tableBody.appendChild(row);
        return;
    }

    users.forEach(user => {
        const row = document.createElement("tr");

        const nameCell = document.createElement("td");
        nameCell.textContent = user.name;

        const emailCell = document.createElement("td");
        emailCell.textContent = user.email;

        const usernameCell = document.createElement("td");
        usernameCell.textContent = user.username;

        const roleCell = document.createElement("td");
        roleCell.textContent = user.role;

        row.append(nameCell, emailCell, usernameCell, roleCell);
        tableBody.appendChild(row);
    });
}

const accountSearch = document.getElementById("accountSearch");

if (accountSearch) {
    accountSearch.addEventListener("input", function () {
        displayAccounts(this.value.trim());
    });
}

// ==========================================
// 17. ADMIN ROLE MANAGEMENT
// ==========================================

function displayRoles() {
    const tableBody = document.getElementById("roleTableBody");

    if (!tableBody) return;

    const admin = getCurrentUser();

    if (!admin || admin.role !== "Admin") {
        tableBody.innerHTML = "";
        return;
    }

    const users = getData(USERS_KEY);

    tableBody.innerHTML = "";

    if (users.length === 0) {
        tableBody.textContent = "No registered accounts found.";
        return;
    }

    users.forEach(account => {
        const row = document.createElement("tr");

        const nameCell = document.createElement("td");
        nameCell.textContent = account.name;

        const currentRoleCell = document.createElement("td");
        currentRoleCell.textContent = account.role;

        const changeCell = document.createElement("td");
        const actionCell = document.createElement("td");

        if (account.id === admin.id || account.role === "Admin") {
            changeCell.textContent = "Admin role protected";
            actionCell.textContent = "Not editable";
        } else {
            const select = document.createElement("select");
            select.className = "form-select";

            ["Manager", "Auditor", "User"].forEach(role => {
                const option = document.createElement("option");
                option.value = role;
                option.textContent = role;
                select.appendChild(option);
            });

            select.value = account.role;

            const saveButton = document.createElement("button");
            saveButton.type = "button";
            saveButton.className = "btn btn-primary btn-sm mt-2";
            saveButton.textContent = "Save Role";

            saveButton.addEventListener("click", () => {
                changeUserRole(account.id, select.value);
            });

            changeCell.appendChild(select);
            actionCell.appendChild(saveButton);
        }

        row.append(nameCell, currentRoleCell, changeCell, actionCell);
        tableBody.appendChild(row);
    });
}

function changeUserRole(userId, newRole) {
    const admin = getCurrentUser();

    if (!admin || admin.role !== "Admin") {
        alert("Only Admin can change account roles.");
        return;
    }

    if (!["Manager", "Auditor", "User"].includes(newRole)) {
        alert("Invalid role selected.");
        return;
    }

    const users = getData(USERS_KEY);
    const account = users.find(user => user.id === userId);

    if (!account) {
        alert("Account not found.");
        return;
    }

    if (account.id === admin.id || account.role === "Admin") {
        alert("The Admin role cannot be changed here.");
        return;
    }

    const oldRole = account.role;
    account.role = newRole;

    saveData(USERS_KEY, users);

    addAuditLog(
        "Role Changed",
        `${account.name}: ${oldRole} changed to ${newRole}`
    );

    displayAccounts();
    displayRoles();
    updateDashboardCounts();

    alert(`${account.name}'s role has been updated to ${newRole}.`);
}

// ==========================================
// 18. DASHBOARD COUNTS
// ==========================================

function updateDashboardCounts() {
    const user = getCurrentUser();

    if (!user) return;

    const assets = getUserAssets();

    const requests = getData(REQUESTS_KEY).filter(request =>
        user.role === "Admin" || request.requesterId === user.id
    );

    const logs = getData(AUDIT_KEY);
    const users = getData(USERS_KEY);

    const setText = (id, value) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    };

    setText(
        "identityCount",
        user.role === "Admin" ? users.length : "1"
    );

    setText("assetCount", assets.length);
    setText("requestCount", requests.length);

    setText(
        "activityCount",
        user.role === "Admin" || user.role === "Auditor"
            ? logs.length
            : logs.filter(log => log.performedBy === user.name).length
    );
}

// ==========================================
// 19. LOGOUT
// ==========================================

const logoutButtons = document.querySelectorAll(
    "#logoutButton, .logout-button, [data-action='logout']"
);

logoutButtons.forEach(button => {
    button.addEventListener("click", function (event) {
        event.preventDefault();

        addAuditLog("Logout", "User logged out");

        sessionStorage.removeItem(SESSION_KEY);

        window.location.href = "nexa.html";
    });
});

// ==========================================
// 20. CONTACT FORM
// ==========================================

const contactForm = document.getElementById("contactForm");

if (contactForm) {
    contactForm.addEventListener("submit", function (event) {
        event.preventDefault();

        alert("Thank you! Your message has been submitted.");
        contactForm.reset();
    });
}

// ==========================================
// 21. ADMIN ACCOUNT RECOVERY / SETUP
// ==========================================

const initialAdminSetupButton =
    document.getElementById("showAdminSetupButton");

const initialAdminSetupPanel =
    document.getElementById("initialAdminSetupPanel");

const initialAdminForm =
    document.getElementById("initialAdminForm");

// Check whether an Admin account exists.
function checkInitialAdminSetup() {
    const users = getData(USERS_KEY);

    const adminExists = users.some(
        user => user.role === "Admin"
    );

    if (initialAdminSetupButton) {
        initialAdminSetupButton.style.display =
            adminExists ? "none" : "block";
    }

    if (initialAdminSetupPanel) {
        initialAdminSetupPanel.style.display = "none";
    }
}

// Show setup form only when no Admin exists.
if (initialAdminSetupButton) {
    initialAdminSetupButton.addEventListener("click", function () {

        const adminExists = getData(USERS_KEY).some(
            user => user.role === "Admin"
        );

        if (adminExists) {
            alert("An Admin account already exists.");
            checkInitialAdminSetup();
            return;
        }

        if (initialAdminSetupPanel) {
            initialAdminSetupPanel.style.display = "block";
        }
    });
}

// Create a new Admin account.
if (initialAdminForm) {
    initialAdminForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const users = getData(USERS_KEY);

        // Prevent duplicate Admin accounts.
        if (users.some(user => user.role === "Admin")) {
            alert("An Admin account already exists.");
            checkInitialAdminSetup();
            return;
        }

        const name =
            document.getElementById("initialAdminName")?.value.trim();

        const email =
            document.getElementById("initialAdminEmail")?.value.trim().toLowerCase();

        const username =
            document.getElementById("initialAdminUsername")?.value.trim();

        const password =
            document.getElementById("initialAdminPassword")?.value;

        const confirmPassword =
            document.getElementById("initialAdminConfirmPassword")?.value;

        if (!name || !email || !username || !password || !confirmPassword) {
            alert("Please fill in all the fields.");
            return;
        }

        if (password.length < 8) {
            alert("Password must contain at least 8 characters.");
            return;
        }

        if (password !== confirmPassword) {
            alert("Passwords do not match.");
            return;
        }

        const duplicate = users.some(user =>
            user.email?.toLowerCase() === email ||
            user.username?.toLowerCase() === username.toLowerCase()
        );

        if (duplicate) {
            alert("This email or username is already registered.");
            return;
        }

        try {
            const salt = generateSalt();
            const passwordHash = await hashPassword(password, salt);

            const newAdmin = {
                id: crypto.randomUUID(),
                name,
                email,
                username,
                passwordHash,
                salt,
                role: "Admin",
                did: generateDID(),
                permissions: [
                    "manage_roles",
                    "manage_accounts",
                    "mint_assets",
                    "assign_assets",
                    "review_requests",
                    "view_audit"
                ],
                createdAt: new Date().toISOString()
            };

            users.push(newAdmin);
            saveData(USERS_KEY, users);

            addAuditLog(
                "Admin Account Recovery",
                "A replacement Admin account was created."
            );

            initialAdminForm.reset();

            if (initialAdminSetupPanel) {
                initialAdminSetupPanel.style.display = "none";
            }

            checkInitialAdminSetup();

            alert(
                "New Admin account created successfully! " +
                "Please log in using your new credentials."
            );

        } catch (error) {
            console.error("Admin setup error:", error);
            alert("Unable to create Admin account. Please try again.");
        }
    });
}

// Run Admin setup check.
checkInitialAdminSetup();

// ==========================================
// 22. AUDITOR DASHBOARD REPORTS
// ==========================================

// Reusable function to fill Auditor tables.
function fillAuditorTable(tableId, records, emptyMessage, columnCount) {
    const tableBody = document.getElementById(tableId);

    if (!tableBody) return;

    tableBody.innerHTML = "";

    if (records.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = columnCount;
        cell.className = "text-center text-secondary";
        cell.textContent = emptyMessage;

        row.appendChild(cell);
        tableBody.appendChild(row);
        return;
    }

    records.forEach(record => {
        const row = document.createElement("tr");

        record.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value || "Not available";
            row.appendChild(cell);
        });

        tableBody.appendChild(row);
    });
}


// Load all Auditor reports.
function displayAuditorReports() {
    const user = getCurrentUser();

    if (!user || user.role !== "Auditor") return;

    const logs = getData(AUDIT_KEY);
    const assets = getData(ASSETS_KEY);
    const requests = getData(REQUESTS_KEY);

    // 1. USER ACTIVITIES
    const userActivities = logs.map(log => [
        log.performedBy,
        log.action,
        log.date,
        log.role
    ]);

    fillAuditorTable(
        "auditorUserActivityBody",
        userActivities,
        "No user activity records available.",
        4
    );


    // 2. ASSET RECORDS
    const assetRecords = assets.map(asset => [
        asset.name,
        asset.type,
        asset.assignedToName || "Not assigned",
        "Recorded"
    ]);

    fillAuditorTable(
        "auditorAssetRecordsBody",
        assetRecords,
        "No asset records available.",
        4
    );


    // 3. ACCESS REPORTS
    const accessReports = requests.map(request => [
        request.requesterName,
        request.assetName || "Unknown asset",
        request.requestedPermission,
        request.status
    ]);

    fillAuditorTable(
        "auditorAccessReportsBody",
        accessReports,
        "No access report records available.",
        4
    );


    // 4. IDENTITY CHANGES
    // Include registration and identity-related audit events.
    const identityLogs = logs.filter(log => {
        const action = (log.action || "").toLowerCase();
        const details = (log.details || "").toLowerCase();

        return (
            action.includes("identity") ||
            action.includes("registration") ||
            action.includes("did") ||
            details.includes("identity") ||
            details.includes("did")
        );
    });

    const identityChanges = identityLogs.map(log => [
        log.performedBy,
        log.action + " - " + log.details,
        log.date,
        "Recorded"
    ]);

    fillAuditorTable(
        "auditorIdentityChangesBody",
        identityChanges,
        "No identity-related records available.",
        4
    );
}


// Refresh Auditor reports when dashboard data changes.
function refreshAuditorDashboard() {
    const user = getCurrentUser();

    if (user && user.role === "Auditor") {
        displayAuditorReports();
        displayAuditLogs();
        updateDashboardCounts();
    }
}


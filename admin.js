
// =====================================
// SUPABASE KAPCSOLAT
// =====================================

const SUPABASE_URL = "https://ndqygpqrfsoemzdzkvmw.supabase.co";

// IDE MÁSOLD A SUPABASE PUBLISHABLE KULCSOT!
const SUPABASE_ANON_KEY = "sb_publishable_MYT54PMMRqnjyV4AAoZ_1A_uYYjs8eg";

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

// =====================================
// ADMINISZTRÁTOROK
// =====================================

const allowedEmails = [
    "elizabeteszenyi1@gmail.com",
    "matecseh26@gmail.com"
];

// =====================================
// HTML ELEMEK
// =====================================

const loginSection = document.getElementById("loginSection");
const adminSection = document.getElementById("adminSection");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const applicantsTable = document.getElementById("applicantsTable");
const statusMessage = document.getElementById("statusMessage");

// =====================================
// FELÜLET VÁLTÁSA
// =====================================

function showLogin() {
    loginSection.hidden = false;
    adminSection.hidden = true;
}

function showAdmin() {
    loginSection.hidden = true;
    adminSection.hidden = false;
}

// =====================================
// BEJELENTKEZÉS
// =====================================

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    loginError.textContent = "Bejelentkezés...";

    const email = document.getElementById("loginEmail")
        .value.trim().toLowerCase();

    const password = document.getElementById("loginPassword").value;

    if (!allowedEmails.includes(email)) {
        loginError.textContent =
            "Ez az e-mail-cím nem adminisztrátori fiók.";
        return;
    }

    const { error } = await db.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        loginError.textContent = "Hibás e-mail-cím vagy jelszó.";
        return;
    }

    loginError.textContent = "";
    await checkSession();
});

// =====================================
// BEJELENTKEZÉS ELLENŐRZÉSE
// =====================================

async function checkSession() {
    const { data, error } = await db.auth.getSession();

    if (error || !data.session) {
        showLogin();
        return;
    }

    const email = data.session.user.email?.toLowerCase();

    if (!allowedEmails.includes(email)) {
        await db.auth.signOut();
        showLogin();
        loginError.textContent = "Nincs adminisztrátori jogosultságod.";
        return;
    }

    showAdmin();
    await loadApplicants();
}

// =====================================
// JELENTKEZŐK BETÖLTÉSE
// =====================================

async function loadApplicants() {
    statusMessage.textContent = "Adatok betöltése...";
    applicantsTable.replaceChildren();

    const { data, error } = await db
        .from("jelentkezok")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        statusMessage.textContent =
            "Hiba az adatok betöltésekor: " + error.message;
        return;
    }

    document.getElementById("totalCount").textContent = data.length;

    const newCount = data.filter(
        item => !item.statusz || item.statusz === "Új"
    ).length;

    document.getElementById("newCount").textContent = newCount;

    if (data.length === 0) {
        statusMessage.textContent = "Még nincs jelentkező.";
        return;
    }

    statusMessage.textContent = "";

    data.forEach(applicant => {
        const row = document.createElement("tr");

        function addCell(value) {
            const cell = document.createElement("td");
            cell.textContent = value ?? "";
            row.appendChild(cell);
            return cell;
        }

       addCell(applicant.nev);
addCell(applicant.telefonszam);

addCell(
    applicant.szuletesi_datum
        ? new Date(applicant.szuletesi_datum + "T00:00:00")
            .toLocaleDateString("hu-HU")
        : ""
);

addCell(applicant.email);
addCell(applicant.megjegyzes);
        addCell(
            applicant.created_at
                ? new Date(applicant.created_at).toLocaleString("hu-HU")
                : ""
        );

        // STÁTUSZ

        const statusCell = document.createElement("td");
        const select = document.createElement("select");

        ["Új", "Folyamatban", "Lezárva"].forEach(status => {
            const option = document.createElement("option");
            option.value = status;
            option.textContent = status;
            select.appendChild(option);
        });

        const originalStatus = applicant.statusz || "Új";
        select.value = originalStatus;

        select.addEventListener("change", async function() {
            select.disabled = true;

            const { error } = await db
                .from("jelentkezok")
                .update({ statusz: select.value })
                .eq("id", applicant.id);

            if (error) {
                alert("Nem sikerült módosítani az állapotot.");
                select.value = originalStatus;
            } else {
                await loadApplicants();
                return;
            }

            select.disabled = false;
        });

        statusCell.appendChild(select);
        row.appendChild(statusCell);

        // TÖRLÉS

        const actionCell = document.createElement("td");
        const deleteButton = document.createElement("button");

        deleteButton.textContent = "Törlés";
        deleteButton.className = "delete-button";

        deleteButton.addEventListener("click", async function() {
            if (!confirm("Biztosan törlöd ezt a jelentkezést?")) {
                return;
            }

            deleteButton.disabled = true;

            const { error } = await db
                .from("jelentkezok")
                .delete()
                .eq("id", applicant.id);

            if (error) {
                alert("Nem sikerült törölni a jelentkezést.");
                deleteButton.disabled = false;
            } else {
                await loadApplicants();
            }
        });

        actionCell.appendChild(deleteButton);
        row.appendChild(actionCell);

        applicantsTable.appendChild(row);
    });
}

// =====================================
// FRISSÍTÉS
// =====================================

document.getElementById("refreshButton")
    .addEventListener("click", loadApplicants);

// =====================================
// KIJELENTKEZÉS
// =====================================

document.getElementById("logoutButton")
    .addEventListener("click", async function() {
        await db.auth.signOut();
        showLogin();
    });

// =====================================
// AUTOMATIKUS ELLENŐRZÉS
// =====================================

checkSession();

const path = require("path");
const fs = require("fs");

let Database;
try {
    Database = require("node:sqlite").DatabaseSync;
} catch (err) {
    Database = require("better-sqlite3");
}

const dataDir = path.join(__dirname, "..", "data");

if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(
    path.join(dataDir, "aparaty.db")
);

db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
    CREATE TABLE IF NOT EXISTS aparaty (
        id INTEGER PRIMARY KEY,
        nazwa TEXT NOT NULL,
        producent TEXT NOT NULL,
        typ TEXT,
        rozdzielczosc TEXT,
        cena REAL,
        opis TEXT,
        zdjecie TEXT
    );

    CREATE TABLE IF NOT EXISTS obiektywy (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        aparat_id INTEGER NOT NULL,
        nazwa TEXT NOT NULL,
        FOREIGN KEY (aparat_id)
            REFERENCES aparaty(id)
            ON DELETE CASCADE
    );
`);

// Import danych tylko wtedy, gdy baza jest pusta
const liczbaAparatow = db.prepare(
    "SELECT COUNT(*) AS liczba FROM aparaty"
).get().liczba;

if (liczbaAparatow === 0) {
    const plikJSON = path.join(
        __dirname, "..", "aparaty.json"
    );

    const aparaty = JSON.parse(
        fs.readFileSync(plikJSON, "utf8")
    );

    const dodajAparat = db.prepare(`
        INSERT INTO aparaty
        (id, nazwa, producent, typ, rozdzielczosc,
         cena, opis, zdjecie)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const dodajObiektyw = db.prepare(`
        INSERT INTO obiektywy (aparat_id, nazwa)
        VALUES (?, ?)
    `);

    db.exec("BEGIN");
    for (const aparat of aparaty) {
        dodajAparat.run(
            aparat.id,
            aparat.nazwa,
            aparat.producent,
            aparat.typ || null,
            aparat.rozdzielczosc || null,
            aparat.cena || null,
            aparat.opis || null,
            aparat.zdjecie || null
        );

        if (Array.isArray(aparat.obiektywy)) {
            for (const obiektyw of aparat.obiektywy) {
                dodajObiektyw.run(
                    aparat.id,
                    obiektyw
                );
            }
        }
    }
    db.exec("COMMIT");

    console.log("Zaimportowano " + aparaty.length + " aparatow.");
}

module.exports = db;
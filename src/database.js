
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const dataDir = path.join(__dirname, "..", "data");

if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(
    path.join(dataDir, "aparaty.db")
);

db.pragma("foreign_keys = ON");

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

    const importuj = db.transaction(() => {
        for (const aparat of aparaty) {
            dodajAparat.run(
                aparat.id,
                aparat.nazwa,
                aparat.producent,
                aparat.typ,
                aparat.rozdzielczosc,
                aparat.cena,
                aparat.opis,
                aparat.zdjecie
            );

            for (const obiektyw of aparat.obiektywy) {
                dodajObiektyw.run(
                    aparat.id,
                    obiektyw
                );
            }
        }
    });

    importuj();
    console.log(`Zaimportowano ${aparaty.length} aparatów.`);
}

module.exports = db;

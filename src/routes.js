const express = require("express");
const db = require("./database");

const router = express.Router();

const LOGIN = "admin";
const HASLO = "haslo123";

// Sprawdzenie hasła (post, put, delete)
function sprawdzAutoryzacje(req, res, next) {
    const naglowek = req.headers.authorization;

    if (!naglowek) {
        res.setHeader("WWW-Authenticate", 'Basic realm="API"');
        return res.status(401).json({ blad: "Brak naglowka Authorization" });
    }

    const czesci = naglowek.split(" ");
    if (czesci[0] !== "Basic" || !czesci[1]) {
        return res.status(401).json({ blad: "Wymagane uwierzytelnianie Basic" });
    }

    const tekst = Buffer.from(czesci[1], "base64").toString("utf8");
    const daneLogowania = tekst.split(":");
    const login = daneLogowania[0];
    const haslo = daneLogowania[1];

    if (login === LOGIN && haslo === HASLO) {
        next();
    } else {
        return res.status(401).json({ blad: "Niepoprawny login lub haslo" });
    }
}


// Negocjacja treści json yaml
function zamienNaYaml(dane, poziom) {
    let wciecie = "";
    for (let i = 0; i < poziom; i++) {
        wciecie = wciecie + "  ";
    }

    if (Array.isArray(dane)) {
        if (dane.length === 0) {
            return wciecie + "[]\n";
        }

        let wynik = "";
        for (let i = 0; i < dane.length; i++) {
            let element = dane[i];
            if (element !== null && typeof element === "object") {
                wynik = wynik + wciecie + "-\n" + zamienNaYaml(element, poziom + 1);
            } else {
                wynik = wynik + wciecie + "- " + element + "\n";
            }
        }
        return wynik;
    }

    if (dane !== null && typeof dane === "object") {
        let wynik = "";
        for (let klucz in dane) {
            let wartosc = dane[klucz];
            if (wartosc !== null && typeof wartosc === "object") {
                wynik = wynik + wciecie + klucz + ":\n" + zamienNaYaml(wartosc, poziom + 1);
            } else if (wartosc === null || wartosc === undefined) {
                wynik = wynik + wciecie + klucz + ": null\n";
            } else {
                wynik = wynik + wciecie + klucz + ": " + wartosc + "\n";
            }
        }
        return wynik;
    }

    return wciecie + dane + "\n";
}

function wyslijOdpowiedz(req, res, kodStatusu, dane) {
    const format = req.accepts(["application/json", "application/yaml", "application/x-yaml", "text/yaml"]);

    if (format === "application/json") {
        res.setHeader("Content-Type", "application/json");
        return res.status(kodStatusu).json(dane);
    } else if (format === "application/yaml" || format === "application/x-yaml" || format === "text/yaml") {
        res.setHeader("Content-Type", "application/yaml; charset=utf-8");
        const yaml = zamienNaYaml(dane, 0);
        return res.status(kodStatusu).send(yaml);
    } else {
        return res.status(406).json({
            blad: "Nieobslugiwany format w naglowku Accept. Uzyj application/json lub application/yaml."
        });
    }
}

router.get("/aparaty", function (req, res) {
    const aparaty = db.prepare("SELECT * FROM aparaty").all();
    const zapytanieObiektywy = db.prepare("SELECT id, nazwa FROM obiektywy WHERE aparat_id = ?");

    for (let i = 0; i < aparaty.length; i++) {
        const listaObiektywow = zapytanieObiektywy.all(aparaty[i].id);
        aparaty[i].obiektywy = listaObiektywow;
    }

    return wyslijOdpowiedz(req, res, 200, aparaty);
});

router.get("/aparaty/:id", function (req, res) {
    const id = req.params.id;
    const aparat = db.prepare("SELECT * FROM aparaty WHERE id = ?").get(id);

    if (!aparat) {
        return wyslijOdpowiedz(req, res, 404, { blad: "Nie znaleziono aparatu" });
    }

    const obiektywy = db.prepare("SELECT id, nazwa FROM obiektywy WHERE aparat_id = ?").all(id);
    aparat.obiektywy = obiektywy;

    return wyslijOdpowiedz(req, res, 200, aparat);
});

router.post("/aparaty", sprawdzAutoryzacje, function (req, res) {
    const nazwa = req.body.nazwa;
    const producent = req.body.producent;
    const typ = req.body.typ || null;
    const rozdzielczosc = req.body.rozdzielczosc || null;
    const cena = req.body.cena || null;
    const opis = req.body.opis || null;
    const zdjecie = req.body.zdjecie || null;
    const obiektywy = req.body.obiektywy;

    if (!nazwa || !producent) {
        return wyslijOdpowiedz(req, res, 400, { blad: "Pola nazwa i producent są wymagane" });
    }

    const wynik = db.prepare(
        "INSERT INTO aparaty (nazwa, producent, typ, rozdzielczosc, cena, opis, zdjecie) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(nazwa, producent, typ, rozdzielczosc, cena, opis, zdjecie);

    const noweId = wynik.lastInsertRowid;

    if (Array.isArray(obiektywy)) {
        const dodajObiektyw = db.prepare("INSERT INTO obiektywy (aparat_id, nazwa) VALUES (?, ?)");
        for (let i = 0; i < obiektywy.length; i++) {
            dodajObiektyw.run(noweId, obiektywy[i]);
        }
    }

    const nowyAparat = db.prepare("SELECT * FROM aparaty WHERE id = ?").get(noweId);
    nowyAparat.obiektywy = db.prepare("SELECT id, nazwa FROM obiektywy WHERE aparat_id = ?").all(noweId);

    return wyslijOdpowiedz(req, res, 201, nowyAparat);
});


router.put("/aparaty/:id", sprawdzAutoryzacje, function (req, res) {
    const id = req.params.id;
    const istniejacy = db.prepare("SELECT * FROM aparaty WHERE id = ?").get(id);

    if (!istniejacy) {
        return wyslijOdpowiedz(req, res, 404, { blad: "Nie znaleziono aparatu do edycji" });
    }

    const nazwa = req.body.nazwa;
    const producent = req.body.producent;
    const typ = req.body.typ || null;
    const rozdzielczosc = req.body.rozdzielczosc || null;
    const cena = req.body.cena || null;
    const opis = req.body.opis || null;
    const zdjecie = req.body.zdjecie || null;

    if (!nazwa || !producent) {
        return wyslijOdpowiedz(req, res, 400, { blad: "Pola nazwa i producent sa wymagane" });
    }

    db.prepare(
        "UPDATE aparaty SET nazwa = ?, producent = ?, typ = ?, rozdzielczosc = ?, cena = ?, opis = ?, zdjecie = ? WHERE id = ?"
    ).run(nazwa, producent, typ, rozdzielczosc, cena, opis, zdjecie, id);

    const zaktualizowany = db.prepare("SELECT * FROM aparaty WHERE id = ?").get(id);
    zaktualizowany.obiektywy = db.prepare("SELECT id, nazwa FROM obiektywy WHERE aparat_id = ?").all(id);

    return wyslijOdpowiedz(req, res, 200, zaktualizowany);
});


router.delete("/aparaty/:id", sprawdzAutoryzacje, function (req, res) {
    const id = req.params.id;
    const wynik = db.prepare("DELETE FROM aparaty WHERE id = ?").run(id);

    if (wynik.changes === 0) {
        return wyslijOdpowiedz(req, res, 404, { blad: "Nie znaleziono aparatu do usunięcia" });
    }

    return wyslijOdpowiedz(req, res, 200, { komunikat: "Aparat został usunięty" });
});



router.get("/aparaty/:aparatId/obiektywy", function (req, res) {
    const aparatId = req.params.aparatId;
    const aparat = db.prepare("SELECT * FROM aparaty WHERE id = ?").get(aparatId);

    if (!aparat) {
        return wyslijOdpowiedz(req, res, 404, { blad: "Nie znaleziono aparatu" });
    }

    const obiektywy = db.prepare("SELECT id, aparat_id, nazwa FROM obiektywy WHERE aparat_id = ?").all(aparatId);
    return wyslijOdpowiedz(req, res, 200, obiektywy);
});

router.get("/aparaty/:aparatId/obiektywy/:obiektywId", function (req, res) {
    const aparatId = req.params.aparatId;
    const obiektywId = req.params.obiektywId;

    const obiektyw = db.prepare(
        "SELECT id, aparat_id, nazwa FROM obiektywy WHERE id = ? AND aparat_id = ?"
    ).get(obiektywId, aparatId);

    if (!obiektyw) {
        return wyslijOdpowiedz(req, res, 404, { blad: "Nie znaleziono obiektywu dla tego aparatu" });
    }

    return wyslijOdpowiedz(req, res, 200, obiektyw);
});

router.post("/aparaty/:aparatId/obiektywy", sprawdzAutoryzacje, function (req, res) {
    const aparatId = req.params.aparatId;
    const nazwa = req.body.nazwa;

    const aparat = db.prepare("SELECT * FROM aparaty WHERE id = ?").get(aparatId);
    if (!aparat) {
        return wyslijOdpowiedz(req, res, 404, { blad: "Nie znaleziono aparatu" });
    }

    if (!nazwa) {
        return wyslijOdpowiedz(req, res, 400, { blad: "Pole nazwa obiektywu jest wymagane" });
    }

    const wynik = db.prepare("INSERT INTO obiektywy (aparat_id, nazwa) VALUES (?, ?)").run(aparatId, nazwa);
    const nowyObiektyw = db.prepare("SELECT id, aparat_id, nazwa FROM obiektywy WHERE id = ?").get(wynik.lastInsertRowid);

    return wyslijOdpowiedz(req, res, 201, nowyObiektyw);
});

router.put("/aparaty/:aparatId/obiektywy/:obiektywId", sprawdzAutoryzacje, function (req, res) {
    const aparatId = req.params.aparatId;
    const obiektywId = req.params.obiektywId;
    const nazwa = req.body.nazwa;

    if (!nazwa) {
        return wyslijOdpowiedz(req, res, 400, { blad: "Pole nazwa obiektywu jest wymagane" });
    }

    const wynik = db.prepare(
        "UPDATE obiektywy SET nazwa = ? WHERE id = ? AND aparat_id = ?"
    ).run(nazwa, obiektywId, aparatId);

    if (wynik.changes === 0) {
        return wyslijOdpowiedz(req, res, 404, { blad: "Nie znaleziono obiektywu dla tego aparatu" });
    }

    const zaktualizowany = db.prepare("SELECT id, aparat_id, nazwa FROM obiektywy WHERE id = ?").get(obiektywId);
    return wyslijOdpowiedz(req, res, 200, zaktualizowany);
});

router.delete("/aparaty/:aparatId/obiektywy/:obiektywId", sprawdzAutoryzacje, function (req, res) {
    const aparatId = req.params.aparatId;
    const obiektywId = req.params.obiektywId;

    const wynik = db.prepare("DELETE FROM obiektywy WHERE id = ? AND aparat_id = ?").run(obiektywId, aparatId);

    if (wynik.changes === 0) {
        return wyslijOdpowiedz(req, res, 404, { blad: "Nie znaleziono obiektywu dla tego aparatu" });
    }

    return wyslijOdpowiedz(req, res, 200, { komunikat: "Obiektyw zostal usuniety" });
});

module.exports = router;
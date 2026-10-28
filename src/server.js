
const express = require("express");
const db = require("./database");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        message: "API aparatow fotograficznych",
        status: "dziala"
    });
});

app.get("/api/aparaty", (req, res) => {
    const aparaty = db.prepare(
        "SELECT * FROM aparaty"
    ).all();

    const pobierzObiektywy = db.prepare(
        "SELECT nazwa FROM obiektywy WHERE aparat_id = ?"
    );

    const wynik = aparaty.map((aparat) => ({
        ...aparat,
        obiektywy: pobierzObiektywy
            .all(aparat.id)
            .map((obiektyw) => obiektyw.nazwa)
    }));

    res.json(wynik);
});

app.listen(PORT, () => {
    console.log(`Serwer dziala na porcie ${PORT}`);
});

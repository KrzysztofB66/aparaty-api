const express = require("express");
const routes = require("./routes");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get("/", function (req, res) {
    res.json({
        message: "API aparatow fotograficznych",
        status: "dziala"
    });
});

app.use("/api", routes);
app.use(function (req, res) {
    res.status(404).json({ blad: "Nie znaleziono adresu" });
});

app.use(function (err, req, res, next) {
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ blad: "Bledny format JSON" });
    }

    console.log(err);
    return res.status(500).json({ blad: "Blad serwera" });
});

app.listen(PORT, function () {
    console.log("Serwer dziala na porcie " + PORT);
});
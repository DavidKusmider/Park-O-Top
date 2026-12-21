<?php
require_once __DIR__ . '/PHP/config.php';
require_login_page();
$pageTitle = 'Historique';
?>
<!DOCTYPE html>
<html lang="fr">
    <head>
        <?php include_once("head.php"); ?>
        <script src="JS/userProfile.js"></script>
    </head>

    <body onload="initDates()">
        <?php include_once("Header.php"); ?>

        <section class="page-hero">
            <div class="container">
                <span class="eyebrow">Mes stationnements</span>
                <h1 id="profileTitle">Historique</h1>
                <p>Vos dépenses, votre parking favori et le nombre de stationnements sur la période choisie.</p>
            </div>
        </section>

        <main id="main" class="container page">
            <div class="card" id="navProfileTime">
                <div class="date-range">
                    <div class="field">
                        <label for="Start_date">Du</label>
                        <input type="date" id="Start_date" name="Start_date" oninput="refreshDate()" min="2010-01-01" max="2030-12-31">
                    </div>
                    <div class="field">
                        <label for="End_date">Au</label>
                        <input type="date" id="End_date" name="End_date" oninput="refreshDate()" min="2010-01-01" max="2030-12-31">
                    </div>
                </div>
                <p class="alert alert--error" id="date_error_message" style="display: none;" role="alert">La date de fin est avant la date de début.</p>
            </div>

            <div class="stats" id="profileTable" style="margin-top: var(--space-5);">
                <div class="stat" style="--stat-clr: var(--clr-blue)">
                    <span class="stat__label">Dépenses totales</span>
                    <span class="stat__value" id="expensesProfileTable">…</span>
                    <a href="userGraphs.php" class="btn btn--sm" style="--clr: var(--clr-blue)">Graphiques</a>
                </div>
                <div class="stat" style="--stat-clr: var(--clr-amber)">
                    <span class="stat__label">Parking favori</span>
                    <span class="stat__value" id="favoriteParkingProfileTable">…</span>
                    <a href="predictExpenses.php" class="btn btn--sm" style="--clr: var(--clr-amber)">Prédiction des dépenses</a>
                </div>
                <div class="stat" style="--stat-clr: var(--clr-green)">
                    <span class="stat__label">Nombre de stationnements</span>
                    <span class="stat__value" id="visitedProfileTable">…</span>
                    <a href="fullHistory.php" class="btn btn--sm" style="--clr: var(--clr-green)">Liste des visites</a>
                </div>
            </div>
        </main>

        <?php include_once("Footer.php"); ?>
    </body>
</html>

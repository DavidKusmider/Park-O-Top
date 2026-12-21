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
            <section class="card budget" id="budgetCard" aria-labelledby="budgetTitle">
                <div class="budget__head">
                    <div>
                        <span class="eyebrow">Budget de <?= ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][(int) date('n') - 1] ?></span>
                        <h2 id="budgetTitle"><span id="budgetSpent"><span class="skeleton">00,00 €</span></span> <small class="muted" id="budgetOf"></small></h2>
                    </div>
                    <button type="button" class="btn btn--sm" style="--clr: var(--clr-violet)" id="budgetEdit"><i class="fa-solid fa-sliders" aria-hidden="true"></i> <span>Définir un budget</span></button>
                </div>
                <div class="gauge gauge--lg" id="budgetGauge" hidden><span></span></div>
                <p class="muted budget__hint" id="budgetHint"></p>
                <form class="budget__form" id="budgetForm" hidden>
                    <label for="budgetInput" class="visually-hidden">Budget mensuel en euros</label>
                    <div class="affix">
                        <input class="input" type="number" id="budgetInput" min="1" max="99999" step="1" placeholder="Ex. 60">
                        <span class="affix__end">€ / mois</span>
                    </div>
                    <button type="submit" class="btn btn--sm btn--solid" style="--clr: var(--clr-violet)">Enregistrer</button>
                    <button type="button" class="btn btn--sm" style="--clr: var(--clr-neutral)" id="budgetRemove">Retirer</button>
                </form>
            </section>

            <div class="card" id="navProfileTime" style="margin-top: var(--space-5);">
                <div class="date-range">
                    <div class="field">
                        <label for="Start_date">Du</label>
                        <input type="date" id="Start_date" name="Start_date" oninput="refreshDate()" min="2010-01-01" max="2030-12-31">
                    </div>
                    <div class="field">
                        <label for="End_date">Au</label>
                        <input type="date" id="End_date" name="End_date" oninput="refreshDate()" min="2010-01-01" max="2030-12-31">
                    </div>
                    <div class="chips" role="group" aria-label="Périodes rapides">
                        <button type="button" class="chip" data-period="month" aria-pressed="false">30 jours</button>
                        <button type="button" class="chip" data-period="year" aria-pressed="false">Cette année</button>
                        <button type="button" class="chip" data-period="all" aria-pressed="true">Tout</button>
                    </div>
                </div>
                <p class="alert alert--error" id="date_error_message" style="display: none;" role="alert">La date de fin est avant la date de début.</p>
            </div>

            <div class="stats" id="profileTable" style="margin-top: var(--space-5);">
                <div class="stat" style="--stat-clr: var(--clr-blue)">
                    <span class="stat__icon"><i class="fa-solid fa-euro-sign" aria-hidden="true"></i></span>
                    <span class="stat__label">Dépenses totales</span>
                    <span class="stat__value" id="expensesProfileTable"><span class="skeleton">00,00 €</span></span>
                    <a href="userGraphs.php" class="btn btn--sm" style="--clr: var(--clr-blue)"><i class="fa-solid fa-chart-column" aria-hidden="true"></i> Graphiques</a>
                </div>
                <div class="stat" style="--stat-clr: var(--clr-amber)">
                    <span class="stat__icon"><i class="fa-solid fa-star" aria-hidden="true"></i></span>
                    <span class="stat__label">Parking favori</span>
                    <span class="stat__value" id="favoriteParkingProfileTable"><span class="skeleton">Parking favori</span></span>
                    <a href="predictExpenses.php" class="btn btn--sm" style="--clr: var(--clr-amber)"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Prévisions</a>
                </div>
                <div class="stat" style="--stat-clr: var(--clr-green)">
                    <span class="stat__icon"><i class="fa-solid fa-square-parking" aria-hidden="true"></i></span>
                    <span class="stat__label">Stationnements</span>
                    <span class="stat__value" id="visitedProfileTable"><span class="skeleton">00</span></span>
                    <a href="fullHistory.php" class="btn btn--sm" style="--clr: var(--clr-green)"><i class="fa-solid fa-list" aria-hidden="true"></i> Toutes les visites</a>
                </div>
            </div>
        </main>

        <?php include_once("Footer.php"); ?>
    </body>
</html>

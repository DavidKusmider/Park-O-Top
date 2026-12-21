<?php require_once __DIR__ . '/PHP/logo.php'; ?>
<?php $footerLoggedIn = function_exists('is_logged_in') && is_logged_in(); ?>
<footer class="site-footer">
    <div class="footer-road" aria-hidden="true"></div>
    <div class="container">
        <div class="footer-cta">
            <div>
                <h2>Un parking en tête ?</h2>
                <p>Cherchez une adresse : les parkings publics autour, leur affluence et l'itinéraire en un clic.</p>
            </div>
            <form class="footer-search" action="./index.php" method="get" role="search">
                <label class="visually-hidden" for="footerSearch">Adresse, ville ou lieu</label>
                <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                <input id="footerSearch" name="q" type="search" maxlength="200" placeholder="Adresse, ville, lieu…">
                <button type="submit" class="btn btn--solid btn--pill btn--sm" style="--clr: var(--clr-red)">Chercher</button>
            </form>
        </div>

        <div class="footer-grid">
            <div class="footer-brand">
                <a class="brand" href="./index.php">
                    <?= logo_svg('footer') ?>
                    <span>PARK'O TOP</span>
                </a>
                <p>Trouvez un parking, estimez les places libres, suivez vos dépenses. Gratuit, sans publicité, avec les données ouvertes d'OpenStreetMap.</p>
                <ul class="footer-features">
                    <li><i class="fa-solid fa-bolt" aria-hidden="true"></i> Recherche instantanée</li>
                    <li><i class="fa-solid fa-chart-column" aria-hidden="true"></i> Affluence heure par heure</li>
                    <li><i class="fa-solid fa-route" aria-hidden="true"></i> Itinéraire voiture + à pied</li>
                </ul>
            </div>

            <nav class="footer-col" aria-labelledby="footerExplore">
                <h2 id="footerExplore">Explorer</h2>
                <ul>
                    <li><a href="./index.php"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i> Carte des parkings</a></li>
                    <li><a href="./index.php#favoris"><i class="fa-solid fa-star" aria-hidden="true"></i> Mes favoris</a></li>
                    <li><a href="./aboutUs.php"><i class="fa-solid fa-people-group" aria-hidden="true"></i> L'équipe</a></li>
                </ul>
            </nav>
            <nav class="footer-col" aria-labelledby="footerAccount">
                <h2 id="footerAccount">Mon compte</h2>
                <ul>
                    <?php if ($footerLoggedIn): ?>
                    <li><a href="./history.php"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i> Historique</a></li>
                    <li><a href="./userGraphs.php"><i class="fa-solid fa-chart-line" aria-hidden="true"></i> Graphiques</a></li>
                    <li><a href="./predictExpenses.php"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Prévisions</a></li>
                    <li><a href="./profile.php"><i class="fa-solid fa-user-gear" aria-hidden="true"></i> Paramètres</a></li>
                    <?php else: ?>
                    <li><a href="./registerLogin.php"><i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i> Se connecter</a></li>
                    <li><a href="./registerLogin.php?signup=1"><i class="fa-solid fa-user-plus" aria-hidden="true"></i> Créer un compte</a></li>
                    <?php endif; ?>
                </ul>
            </nav>
            <nav class="footer-col" aria-labelledby="footerHelp">
                <h2 id="footerHelp">Aide</h2>
                <ul>
                    <li><a href="./form.php"><i class="fa-solid fa-envelope" aria-hidden="true"></i> Nous contacter</a></li>
                    <li><a href="./personalData.php"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i> Données personnelles</a></li>
                    <li><a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i> Corriger un parking</a></li>
                </ul>
            </nav>
        </div>

        <div class="footer-bottom">
            <span>© <?= date('Y') ?> PARK'O TOP · fait avec <i class="fa-solid fa-heart" aria-hidden="true"></i><span class="visually-hidden">amour</span> à Cergy</span>
            <span class="footer-credits">
                Données <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>
                · Fond de carte <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>
                · Itinéraires <a href="https://project-osrm.org" target="_blank" rel="noopener">OSRM</a>
            </span>
            <button type="button" class="btn btn--ghost btn--sm footer-top" id="backToTop"><i class="fa-solid fa-arrow-up" aria-hidden="true"></i> Haut de page</button>
        </div>
    </div>
</footer>

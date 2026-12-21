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

        <div id="banner" class="contentProfil">
            <h1 id="profileTitle">HISTORIQUE</h1>
        </div>

        <div class="contentProfil">
            <div id="navProfileTime">

                <div>
                    <label for="Start_date">DU</label>
                    <input type="date" id="Start_date" class="date_input" name="Start_date" oninput="refreshDate()" min="2010-01-01" max="2030-12-31">

                    <label for="End_date">AU</label>
                    <input type="date" id="End_date" class="date_input" name="End_date" oninput="refreshDate()" min="2010-01-01" max="2030-12-31">
                </div>
                    

                <p id="date_error_message" style="display: none;"> La date de fin est inférieure à la date de début !</p>
            </div>
            
            <table id="profileTable">
                <tr>
                    <th>DEPENSES TOTALES</th>
                    <th>PARKING FAVORI</th>
                    <th>NOMBRE DE STATIONNEMENTS</th>
                </tr>
                <tr id="profileTableRowData">
                    <td id="expensesProfileTable"></td>
                    <td id="favoriteParkingProfileTable"></td>
                    <td id="visitedProfileTable"></td>
                </tr>
                <tr id="profileTableLink">
                    <td class="hideBorderCells"><a href="userGraphs.php" class="detailsButtons" style="--clr:#1e9bff"><span>GRAPHIQUES</span><i></i></a></td>
                    <td class="hideBorderCells"><a href="predictExpenses.php" class="detailsButtons" style="--clr:#ffba42"><span>Prédiction des dépenses</span><i></i></a></td>
                    <td class="hideBorderCells"><a href="fullHistory.php" class="detailsButtons" style="--clr:#6eff3e"><span>LISTE DES VISITES</span><i></i></a></td>
                </tr>
			</table>

            <div id="linkDetailledProfile">
                <a href="fullHistory.php" class="detailsButtons" style="--clr:#a98dec"><span>HISTORIQUE DETAILLE</span><i></i></a>
            </div>
        </div>
        
        <?php include_once("Footer.php"); ?>
    </body>
</html>
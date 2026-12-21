<?php
require_once __DIR__ . '/PHP/config.php';
require_login_page();
$pageTitle = 'Profil';
?>

<!DOCTYPE html>
<html lang="fr"> 
    <head>
        <?php include_once("head.php"); ?>
        <script src="JS/userProfile.js"></script>
    </head>

    <body>
        <?php include_once("Header.php"); ?>

        <div id="banner" class="contentProfil">
            <h1 id="profileTitle">INFORMATIONS PERSONNELLES</h1>
        </div>

        <div class="contentProfilPage">
            <div class="contentPage">
                <div class="dataProfile">
                    <h2>Nom</h2>
                    <div id="lastNameProfile"><?= e($_SESSION['VAR_profil']['lastName']) ?></div>
                </div>
                <div class="dataProfile">
                    <h2>Prénom</h2>
                    <div id="firstNameProfile"><?= e($_SESSION['VAR_profil']['firstName']) ?></div>
                </div>
                <div class="dataProfile">
                    <h2>Adresse email</h2>
                    <div id="emailProfile"><?= e($_SESSION['VAR_profil']['email']) ?></div>
                </div>
            </div>
        </div>        
        <?php include_once("Footer.php"); ?>
    </body>
</html>
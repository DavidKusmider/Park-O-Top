<?php
require_once __DIR__ . '/PHP/config.php';
require_login_page();
$pageTitle = 'Profil';
?>
<!DOCTYPE html>
<html lang="fr">
    <head>
        <?php include_once("head.php"); ?>
    </head>

    <body>
        <?php include_once("Header.php"); ?>

        <section class="page-hero">
            <div class="container">
                <span class="eyebrow">Mon compte</span>
                <h1 id="profileTitle">Informations personnelles</h1>
                <p>Les informations liées à votre compte Park'O Top.</p>
            </div>
        </section>

        <main id="main" class="container page">
            <div class="card">
                <div class="profile-head">
                    <img src="./assets/img/user_picture.jpg" alt="">
                    <div>
                        <h2><?= e($_SESSION['VAR_profil']['firstName'] . ' ' . $_SESSION['VAR_profil']['lastName']) ?></h2>
                        <p class="muted">Membre Park'O Top</p>
                    </div>
                </div>
                <dl class="profile-list">
                    <div><dt>Nom</dt><dd id="lastNameProfile"><?= e($_SESSION['VAR_profil']['lastName']) ?></dd></div>
                    <div><dt>Prénom</dt><dd id="firstNameProfile"><?= e($_SESSION['VAR_profil']['firstName']) ?></dd></div>
                    <div><dt>Adresse e-mail</dt><dd id="emailProfile"><?= e($_SESSION['VAR_profil']['email']) ?></dd></div>
                </dl>
                <div class="card__actions">
                    <a href="history.php" class="btn" style="--clr: var(--clr-blue)"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i> Mon historique</a>
                    <a href="form.php" class="btn" style="--clr: var(--clr-violet)"><i class="fa-solid fa-life-ring" aria-hidden="true"></i> Contacter le support</a>
                </div>
            </div>
        </main>

        <?php include_once("Footer.php"); ?>
    </body>
</html>

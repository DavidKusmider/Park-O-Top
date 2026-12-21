<?php
require_once __DIR__ . '/PHP/config.php';
require_login_page();
$pageTitle = 'Mon compte';
$profil = $_SESSION['VAR_profil'];
$budget = db_query('SELECT budget FROM Users WHERE idUser = ?', 'i', [current_user_id()])->get_result()->fetch_row()[0] ?? null;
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
                <h1 id="profileTitle">Paramètres du compte</h1>
                <p>Modifiez vos informations, votre mot de passe et votre budget, ou supprimez votre compte.</p>
            </div>
        </section>

        <main id="main" class="container page account-page">
            <div class="card">
                <div class="profile-head">
                    <img src="./assets/img/user_picture.jpg" alt="">
                    <div>
                        <h2><?= e($profil['firstName'] . ' ' . $profil['lastName']) ?></h2>
                        <p class="muted" id="emailProfile"><?= e($profil['email']) ?></p>
                    </div>
                    <div class="card__actions profile-head__links">
                        <a href="history.php" class="btn btn--sm" style="--clr: var(--clr-blue)"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i> Historique</a>
                        <a href="PHP/exportVisits.php" class="btn btn--sm" style="--clr: var(--clr-green)" download><i class="fa-solid fa-file-csv" aria-hidden="true"></i> Mes visites (CSV)</a>
                    </div>
                </div>
            </div>

            <div class="settings-grid">
                <form class="card settings" method="post" action="PHP/account.php" id="profileForm"><?= csrf_field() ?>
                    <input type="hidden" name="action" value="profile">
                    <h2><i class="fa-solid fa-id-card" aria-hidden="true"></i> Informations</h2>
                    <div class="field">
                        <label for="lastNameProfile">Nom</label>
                        <input class="input" id="lastNameProfile" name="lastName" required maxlength="100" autocomplete="family-name" value="<?= e($profil['lastName']) ?>">
                    </div>
                    <div class="field">
                        <label for="firstNameProfile">Prénom</label>
                        <input class="input" id="firstNameProfile" name="firstName" required maxlength="100" autocomplete="given-name" value="<?= e($profil['firstName']) ?>">
                    </div>
                    <div class="field">
                        <label for="emailInput">Adresse e-mail</label>
                        <input class="input" type="email" id="emailInput" name="email" required maxlength="100" autocomplete="email" value="<?= e($profil['email']) ?>">
                    </div>
                    <button type="submit" class="btn btn--solid" style="--clr: var(--clr-blue)"><i class="fa-solid fa-check" aria-hidden="true"></i> Enregistrer</button>
                </form>

                <form class="card settings" method="post" action="PHP/account.php" id="passwordForm"><?= csrf_field() ?>
                    <input type="hidden" name="action" value="password">
                    <h2><i class="fa-solid fa-key" aria-hidden="true"></i> Mot de passe</h2>
                    <div class="field">
                        <label for="currentPasswd">Mot de passe actuel</label>
                        <input class="input" type="password" id="currentPasswd" name="currentPasswd" required autocomplete="current-password">
                    </div>
                    <div class="field">
                        <label for="newPasswd">Nouveau mot de passe (8 caractères minimum, lettres et chiffres)</label>
                        <input class="input" type="password" id="newPasswd" name="newPasswd" required minlength="8" maxlength="128" autocomplete="new-password">
                    </div>
                    <div class="field">
                        <label for="confirmPasswd">Confirmation</label>
                        <input class="input" type="password" id="confirmPasswd" name="confirmPasswd" required minlength="8" maxlength="128" autocomplete="new-password">
                    </div>
                    <button type="submit" class="btn btn--solid" style="--clr: var(--clr-neutral)"><i class="fa-solid fa-lock" aria-hidden="true"></i> Changer le mot de passe</button>
                </form>

                <form class="card settings" method="post" action="PHP/account.php" id="budgetSettings"><?= csrf_field() ?>
                    <input type="hidden" name="action" value="budget">
                    <h2><i class="fa-solid fa-piggy-bank" aria-hidden="true"></i> Budget mensuel</h2>
                    <p class="muted">Suivez vos dépenses du mois sur la page Historique. Laissez vide pour ne pas avoir de budget.</p>
                    <div class="field">
                        <label for="budgetValue">Budget</label>
                        <div class="affix">
                            <input class="input" type="number" id="budgetValue" name="budget" min="1" max="99999" step="0.01" value="<?= $budget === null ? '' : e($budget) ?>" placeholder="Ex. 60">
                            <span class="affix__end">€ / mois</span>
                        </div>
                    </div>
                    <button type="submit" class="btn btn--solid" style="--clr: var(--clr-violet)"><i class="fa-solid fa-check" aria-hidden="true"></i> Enregistrer</button>
                </form>

                <section class="card settings settings--danger" aria-labelledby="deleteTitle">
                    <h2 id="deleteTitle"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Supprimer le compte</h2>
                    <p class="muted">Votre compte, vos visites et vos favoris sont supprimés définitivement. Pensez à exporter vos visites avant.</p>
                    <button type="button" class="btn" style="--clr: var(--danger)" id="deleteAccountButton" data-dialog-open="deleteDialog"><i class="fa-solid fa-trash" aria-hidden="true"></i> Supprimer mon compte</button>
                </section>
            </div>
        </main>

        <dialog class="dialog" id="deleteDialog" aria-labelledby="deleteDialogTitle">
            <form class="dialog__box" method="post" action="PHP/account.php"><?= csrf_field() ?>
                <input type="hidden" name="action" value="delete">
                <h2 id="deleteDialogTitle"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true" style="color: var(--danger)"></i> Supprimer le compte ?</h2>
                <p class="muted">Cette action est définitive. Entrez votre mot de passe pour confirmer.</p>
                <div class="field">
                    <label for="deletePasswd">Mot de passe</label>
                    <input class="input" type="password" id="deletePasswd" name="passwd" required autocomplete="current-password">
                </div>
                <div class="dialog__actions">
                    <button type="button" class="btn btn--sm" style="--clr: var(--clr-neutral)" data-dialog-close>Annuler</button>
                    <button type="submit" class="btn btn--sm btn--solid" style="--clr: var(--danger)" id="confirmDelete"><i class="fa-solid fa-trash" aria-hidden="true"></i> Supprimer définitivement</button>
                </div>
            </form>
        </dialog>

        <?php include_once("Footer.php"); ?>
    </body>
</html>

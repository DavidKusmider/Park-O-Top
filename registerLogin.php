<?php
require_once __DIR__ . '/PHP/config.php';
// Already logged in: nothing to do here
if (is_logged_in()) {
    header('Location: index.php');
    exit;
}
$pageTitle = 'Connexion';
$register = $_SESSION['registerForm'] ?? [];
$loginEmail = $_SESSION['loginEmail'] ?? '';
$showRegister = ($_GET['form'] ?? '') === 'Register';
?>
<!DOCTYPE html>
<html lang="fr">
    <head>
        <?php include_once("head.php"); ?>
    </head>

    <body>
        <?php include_once("Header.php"); ?>

        <main id="main" class="container">
            <div class="auth<?= $showRegister ? ' right-panel-active' : '' ?>" id="container">

                <div class="auth__form auth__signup sign-up-container">
                    <form action="./PHP/registrationCheck.php" method="POST"><?= csrf_field() ?>
                        <span class="eyebrow">Nouveau compte</span>
                        <h1>Créer un compte</h1>
                        <div class="form-grid">
                            <div class="field">
                                <label for="registerLastName">Nom</label>
                                <input type="text" name="lastName" id="registerLastName" maxlength="100" autocomplete="family-name" value="<?= e($register['lastName'] ?? '') ?>" required>
                            </div>
                            <div class="field">
                                <label for="registerFirstName">Prénom</label>
                                <input type="text" name="firstName" id="registerFirstName" maxlength="100" autocomplete="given-name" value="<?= e($register['firstName'] ?? '') ?>" required>
                            </div>
                        </div>
                        <div class="field">
                            <label for="registerEmail">Adresse e-mail</label>
                            <input type="email" name="email" id="registerEmail" maxlength="100" autocomplete="email" value="<?= e($register['email'] ?? '') ?>" required>
                        </div>
                        <div class="field">
                            <label for="registerPasswd">Mot de passe</label>
                            <div class="affix">
                                <input type="password" name="passwd" id="registerPasswd" minlength="8" maxlength="128" autocomplete="new-password" aria-describedby="passwdHint" required>
                                <button type="button" class="affix__end" data-show-password="registerPasswd" aria-label="Afficher le mot de passe"><i class="fa-solid fa-eye"></i></button>
                            </div>
                            <div class="strength" id="passwdStrength" data-level="0" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
                            <span class="field__hint" id="passwdHint">8 caractères minimum, avec au moins une lettre et un chiffre. Ajoutez des symboles pour plus de sécurité.</span>
                        </div>
                        <label class="checkbox"><input type="checkbox" name="valid_conditions" required> <span>J'accepte les <a href="personalData.php" target="_blank">conditions d'utilisation</a></span></label>
                        <button type="submit" class="btn btn--solid btn--block" style="--clr: var(--clr-red)">S'inscrire</button>
                        <p class="auth__switch">Déjà un compte ? <button type="button" data-auth="signin">Se connecter</button></p>
                    </form>
                </div>

                <div class="auth__form auth__signin sign-in-container">
                    <form action="./PHP/connectionCheck.php" method="POST"><?= csrf_field() ?>
                        <span class="eyebrow">Bon retour</span>
                        <h1>Se connecter</h1>
                        <div class="field">
                            <label for="loginEmail">Adresse e-mail</label>
                            <input type="email" name="email" id="loginEmail" autocomplete="username" value="<?= e($loginEmail) ?>" required>
                        </div>
                        <div class="field">
                            <label for="loginPasswd">Mot de passe</label>
                            <div class="affix">
                                <input type="password" name="passwd" id="loginPasswd" autocomplete="current-password" required>
                                <button type="button" class="affix__end" data-show-password="loginPasswd" aria-label="Afficher le mot de passe"><i class="fa-solid fa-eye"></i></button>
                            </div>
                        </div>
                        <button type="submit" class="btn btn--solid btn--block" style="--clr: var(--clr-red)">Se connecter</button>
                        <p class="auth__switch">Pas encore de compte ? <button type="button" data-auth="signup">Créer un compte</button></p>
                    </form>
                </div>

                <div class="auth__overlay-wrap" aria-hidden="false">
                    <div class="auth__overlay">
                        <div class="auth__panel auth__panel--left">
                            <img src="./assets/img/logo3.png" alt="" />
                            <h2>Déjà inscrit ?</h2>
                            <p>Retrouvez votre historique et vos dépenses de stationnement.</p>
                            <button type="button" class="btn" id="signIn">Se connecter</button>
                        </div>
                        <div class="auth__panel auth__panel--right">
                            <img src="./assets/img/logo3.png" alt="" />
                            <h2>Bienvenue sur Park'O Top</h2>
                            <p>Créez un compte pour garder la trace de vos parkings et prévoir vos dépenses.</p>
                            <button type="button" class="btn" id="signUp">S'inscrire</button>
                        </div>
                    </div>
                </div>
            </div>
        </main>

        <script nonce="<?= csp_nonce() ?>">
            const authContainer = document.getElementById("container");
            // Show / hide a password
            document.querySelectorAll("[data-show-password]").forEach((button) => {
                button.addEventListener("click", () => {
                    const input = document.getElementById(button.dataset.showPassword);
                    const show = input.type === "password";
                    input.type = show ? "text" : "password";
                    button.setAttribute("aria-label", show ? "Masquer le mot de passe" : "Afficher le mot de passe");
                    button.innerHTML = show ? '<i class="fa-solid fa-eye-slash"></i>' : '<i class="fa-solid fa-eye"></i>';
                });
            });

            // Password strength (indication only: the server only requires 8 characters)
            const passwd = document.getElementById("registerPasswd");
            passwd.addEventListener("input", () => {
                const v = passwd.value;
                let level = 0;
                if (v.length >= 8) level++;
                if (v.length >= 12) level++;
                if (/[a-z]/.test(v) && /[A-Z]/.test(v)) level++;
                if (/[0-9]/.test(v) && /[^A-Za-z0-9]/.test(v)) level++;
                document.getElementById("passwdStrength").dataset.level = v.length === 0 ? 0 : Math.max(1, level);
            });

            const showSignUp = () => authContainer.classList.add("right-panel-active");
            const showSignIn = () => authContainer.classList.remove("right-panel-active");
            document.getElementById("signUp").addEventListener('click', showSignUp);
            document.getElementById("signIn").addEventListener('click', showSignIn);
            document.querySelectorAll("[data-auth]").forEach((button) => {
                button.addEventListener('click', () => button.dataset.auth === "signup" ? showSignUp() : showSignIn());
            });
            // Link "Créer un compte" (footer): open the sign-up side
            if (new URLSearchParams(location.search).has("signup")) showSignUp();
        </script>

        <?php include_once("Footer.php"); ?>
    </body>
</html>

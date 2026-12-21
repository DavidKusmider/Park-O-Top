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
        <link rel="stylesheet" type="text/css" href="assets/css/register_login.css">
    </head>

    <body>
        <?php include_once("Header.php"); ?>


        <?php 
            if (isset($_GET["message"]) && !empty($_GET["message"]) ) {
                $error_msg = $_GET["message"];
                include("PHP/errorMessage.php");
            }
        ?>
        <div class="CONN-INSC">
            <div class="container_INS_CONN<?= $showRegister ? ' right-panel-active' : '' ?>" id="container">
                <div class="form-container sign-up-container"> 
                    <form action="./PHP/registrationCheck.php" method="POST" class="form"> 
                        <h1 class="titleLogin">Créer un compte</h1>
                        

                        <div class="input-container">
                            <input type="text" name="lastName" class="text-input" id="registerLastName" placeholder="" maxlength="100" autocomplete="family-name" value="<?= e($register['lastName'] ?? '') ?>" required>
                            <label for="registerLastName" class="label">Nom</label>
                        </div>  
                        
                        <div class="input-container">
                            <input type="text" name="firstName" class="text-input" id="registerFirstName" placeholder="" maxlength="100" autocomplete="given-name" value="<?= e($register['firstName'] ?? '') ?>" required>
                            <label for="registerFirstName" class="label">Prénom</label>
                        </div>

                        <div class="input-container">
                            <input type="email" name="email" class="text-input" id="registerEmail" placeholder="" maxlength="100" autocomplete="email" value="<?= e($register['email'] ?? '') ?>" required>
                            <label for="registerEmail" class="label">Adresse e-mail</label>
                        </div>

                        <div class="input-container">
                            <input type="password" name="passwd" class="text-input" id="registerPasswd" placeholder="" minlength="8" autocomplete="new-password" required>
                            <label for="registerPasswd" class="label">Mot de passe (8 caractères min.)</label>
                        </div>

                        <label class="checkmark"><input type="checkbox" name="valid_conditions" required> J'accepte les <a href="personalData.php" target="_blank">conditions d'utilisation</a></label>
                        <input type="submit"  name="submit" value="S'inscrire" class="btn">
                    </form>
                </div>

                <div class="form-container sign-in-container">
                    <form action="./PHP/connectionCheck.php" method="POST" class="form"> 
                        <h1 class="titleLogin">Se connecter</h1>
                        <div class="input-container">
                            <input type="email" name="email" class="text-input" id="loginEmail" placeholder="" autocomplete="username" value="<?= e($loginEmail) ?>" required>
                            <label for="loginEmail" class="label">Adresse e-mail</label>
                        </div>
                        <div class="input-container">
                            <input type="password" name="passwd" class="text-input" id="loginPasswd" placeholder="" autocomplete="current-password" required>
                            <label for="loginPasswd" class="label">Mot de passe</label>
                        </div>
                        <input type="submit"  name="submit" value="Se connecter" class="btn">
                    </form>
                </div>

                <div class="overlay-container">
                    <div class="overlay">
                        <div class="overlay-panel overlay-left">
                            <h1>Bienvenue sur Park'o Top</h1>
                            <img class="imgLogin" src="./assets/img/logo3.png" alt=""/>
                            <button class="press btn" id="signIn">Se connecter</button>
                        </div>

                        <div class="overlay-panel overlay-right">
                            <h1>Bienvenue sur Park'o Top</h1>
                            <img class="imgLogin" src="./assets/img/logo3.png" alt=""/>
                            <button class="press btn" id="signUp" >S'inscrire</button>
                        </div>
                    </div>
                </div>
                
            </div>  

            <script>
                let signUpButton = document.getElementById("signUp")
                let signInButton = document.getElementById("signIn")
                let container = document.getElementById("container")

                signUpButton.addEventListener('click',() => {
                    container.classList.add("right-panel-active");
                })

                signInButton.addEventListener('click',() => {
                    container.classList.remove("right-panel-active");
                })
            </script>
        </div>
        
        <?php include_once("Footer.php"); ?>
    </body>

</html>
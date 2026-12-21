<?php
require_once __DIR__ . '/PHP/config.php';
$pageTitle = 'Contact';
// One-time message after sending the form, and the values to prefill after an error
$flash = $_SESSION['contactFlash'] ?? null;
unset($_SESSION['contactFlash']);
$old = $_SESSION['contactForm'] ?? [];
// Prefill name and email for logged in users
if (!$old && is_logged_in()) {
	$old = ['firstName' => $_SESSION['VAR_profil']['firstName'], 'lastName' => $_SESSION['VAR_profil']['lastName'], 'email' => $_SESSION['VAR_profil']['email']];
}
?>

<!DOCTYPE html>
<html lang="fr">

<head>
	<?php include_once("head.php"); ?>
	<link rel="stylesheet" type="text/css" href="./assets/css/form.css">
</head>

<body>
	<?php include_once("Header.php"); ?>
			<div class="containerForm">
		<div class="form">
			<div class="contact-info">
				<h3 class="title">Demande de contact</h3>
				<p class="text">
				Un problème ? Une question ? Une suggestion ? Ou juste envie de nous envoyer un message ? N'hésitez pas à utiliser ce formulaire pour prendre contact avec l'équipe Park'O Top !
				</p>
				<?php if ($flash): ?>
					<p class="form-flash <?= $flash['type'] === 'success' ? 'form-flash-success' : 'form-flash-error' ?>" role="alert"><?= e($flash['message']) ?></p>
				<?php endif; ?>
			</div>

			<div class="contact-form">  

			<form action="./PHP/formCheck.php" method="post" id="formMsg">
					<h3 class="title">Contactez-nous</h3>
					<div class="input-container">
						<input class="input" type="text" name="firstName" maxlength="40" value="<?= e($old['firstName'] ?? '') ?>" required>
						<label for="">Prénom</label>
						<span>Prénom</span>
					</div>
					<div class="input-container">
						<input class="input" type="text" name="lastName" maxlength="40" value="<?= e($old['lastName'] ?? '') ?>" required>
						<label for="">Nom</label>
						<span>Nom</span>
					</div>
					<div class="input-container">
					<input class="input" type="email" name="email" maxlength="100" value="<?= e($old['email'] ?? '') ?>" required>
						<label for="">Email</label>
						<span>Email</span>
					</div>            
					<div class="input-container">
						<select required name="typeMessage" class="select-type">
								<option value="issue" <?= ($old['typeMessage'] ?? 'issue') === 'issue' ? 'selected' : '' ?>>Problème</option>
								<option value="question" <?= ($old['typeMessage'] ?? 'issue') === 'question' ? 'selected' : '' ?>>Question</option>
								<option value="suggestion" <?= ($old['typeMessage'] ?? 'issue') === 'suggestion' ? 'selected' : '' ?>>Suggestion</option>
						</select>
					</div>

					<div class="input-container">
					<input class="input" type="text" name="subject" maxlength="40" value="<?= e($old['subject'] ?? '') ?>" required>
						<label for="">Sujet du message</label>
						<span>Sujet du message</span>
					</div>

					<div class="input-container textarea">
						<textarea required name="message" class="input" maxlength="500"><?= e($old['message'] ?? '') ?></textarea>
						<label for="">Message</label>
						<span>Message</span>
					</div>
					<input type="submit" value="Soumettre le formulaire" class="btn" />
				</form>
			</div>
		</div>
	</div>
	<script src="./JS/form.js"></script>
			<?php include_once("Footer.php"); ?>
	</body>
</html>
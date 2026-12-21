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
</head>

<body>
	<?php include_once("Header.php"); ?>

	<section class="page-hero">
		<div class="container">
			<span class="eyebrow">Support</span>
			<h1>Contactez-nous</h1>
			<p>Un problème, une question, une suggestion ? L'équipe Park'O Top vous répond.</p>
		</div>
	</section>

	<main id="main" class="container page">
		<div class="contact-grid">
			<div class="card">
				<h2>Demande de contact</h2>
				<p>Un problème ? Une question ? Une suggestion ? Ou juste envie de nous envoyer un message ? N'hésitez pas à utiliser ce formulaire pour prendre contact avec l'équipe Park'O Top !</p>
				<ul class="contact-points">
					<li><i class="fa-solid fa-clock" aria-hidden="true"></i> Réponse sous 48 h ouvrées</li>
					<li><i class="fa-solid fa-bug" aria-hidden="true"></i> Un bug ? Dites-nous sur quelle page et ce que vous faisiez</li>
					<li><i class="fa-solid fa-shield-halved" aria-hidden="true"></i> Vos données ne servent qu'à vous répondre</li>
				</ul>
			</div>

			<div class="card">
				<?php if ($flash): ?>
					<div class="alert <?= $flash['type'] === 'success' ? 'alert--success' : 'alert--error' ?> form-flash" role="alert"><?= e($flash['message']) ?></div>
				<?php endif; ?>
				<form action="./PHP/formCheck.php" method="post" id="formMsg"><?= csrf_field() ?>
					<div class="form-grid">
						<div class="field">
							<label for="contactFirstName">Prénom</label>
							<input id="contactFirstName" type="text" name="firstName" maxlength="40" autocomplete="given-name" value="<?= e($old['firstName'] ?? '') ?>" required>
						</div>
						<div class="field">
							<label for="contactLastName">Nom</label>
							<input id="contactLastName" type="text" name="lastName" maxlength="40" autocomplete="family-name" value="<?= e($old['lastName'] ?? '') ?>" required>
						</div>
						<div class="field">
							<label for="contactEmail">Email</label>
							<input id="contactEmail" type="email" name="email" maxlength="100" autocomplete="email" value="<?= e($old['email'] ?? '') ?>" required>
						</div>
						<div class="field">
							<label for="contactType">Type de message</label>
							<select id="contactType" name="typeMessage" required>
								<option value="issue" <?= ($old['typeMessage'] ?? 'issue') === 'issue' ? 'selected' : '' ?>>Problème</option>
								<option value="question" <?= ($old['typeMessage'] ?? 'issue') === 'question' ? 'selected' : '' ?>>Question</option>
								<option value="suggestion" <?= ($old['typeMessage'] ?? 'issue') === 'suggestion' ? 'selected' : '' ?>>Suggestion</option>
							</select>
						</div>
					</div>
					<div class="field">
						<label for="contactSubject">Sujet du message</label>
						<input id="contactSubject" type="text" name="subject" maxlength="40" value="<?= e($old['subject'] ?? '') ?>" required>
					</div>
					<div class="field">
						<label for="contactMessage">Message</label>
						<textarea id="contactMessage" name="message" maxlength="500" required><?= e($old['message'] ?? '') ?></textarea>
					</div>
					<button type="submit" class="btn btn--solid">Envoyer le message</button>
				</form>
			</div>
		</div>
	</main>

	<?php include_once("Footer.php"); ?>
</body>
</html>

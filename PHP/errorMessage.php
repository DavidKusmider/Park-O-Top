<?php
/*
	Toast message shown at the top of the page (included by Header.php).
	?message=... is an error, ?ok=... a success; "Connecté" is the login success.
	The text is escaped here. Success messages close by themselves (JS/theme.js).
*/
$flashOk = mb_substr((string) ($_GET['ok'] ?? ''), 0, 200);
$flashError = mb_substr((string) ($_GET['message'] ?? ''), 0, 200);
if ($flashError === 'Connecté') {
	$flashOk = 'Vous êtes connecté. Bon stationnement !';
	$flashError = '';
}
$isSuccess = $flashError === '';
$flashText = $isSuccess ? $flashOk : $flashError;
?>
<div class="toasts" id="div_error">
	<div class="toast <?= $isSuccess ? 'toast--success' : 'toast--error' ?>" id="<?= $isSuccess ? 'connecte' : 'errorMsg' ?>" role="<?= $isSuccess ? 'status' : 'alert' ?>"<?= $isSuccess ? ' data-autoclose' : '' ?>>
		<i class="fa-solid <?= $isSuccess ? 'fa-circle-check' : 'fa-circle-exclamation' ?>" aria-hidden="true"></i>
		<span><?= e($flashText) ?></span>
		<button type="button" class="icon-btn" data-toast-close aria-label="Fermer"><i class="fa-solid fa-xmark"></i></button>
	</div>
</div>

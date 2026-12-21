<?php /* Expects $error_msg (plain text, it is escaped here). Shown as a toast; success messages close by themselves (JS/theme.js). */ ?>
<?php $isSuccess = $error_msg === 'Connecté'; ?>
<div class="toasts" id="div_error">
	<div class="toast <?= $isSuccess ? 'toast--success' : 'toast--error' ?>" id="<?= $isSuccess ? 'connecte' : 'errorMsg' ?>" role="<?= $isSuccess ? 'status' : 'alert' ?>"<?= $isSuccess ? ' data-autoclose' : '' ?>>
		<i class="fa-solid <?= $isSuccess ? 'fa-circle-check' : 'fa-circle-exclamation' ?>" aria-hidden="true"></i>
		<span><?= $isSuccess ? 'Vous êtes connecté. Bon stationnement !' : e($error_msg) ?></span>
		<button type="button" class="icon-btn" data-toast-close aria-label="Fermer"><i class="fa-solid fa-xmark"></i></button>
	</div>
</div>

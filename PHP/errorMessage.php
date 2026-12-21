<?php /* Expects $error_msg (plain text, it is escaped here) */ ?>
<div class="container flash" id="div_error">
	<div class="alert <?= $error_msg === 'Connecté' ? 'alert--success' : 'alert--error' ?>" id="<?= $error_msg === 'Connecté' ? 'connecte' : 'errorMsg' ?>" role="alert">
		<i class="fa-solid <?= $error_msg === 'Connecté' ? 'fa-circle-check' : 'fa-circle-exclamation' ?>" aria-hidden="true"></i>
		<span><?= e($error_msg) ?></span>
	</div>
</div>

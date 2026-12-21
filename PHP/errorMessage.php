<?php /* Expects $error_msg (plain text, it is escaped here) */ ?>
<div id="div_error">
	<section id="<?= $error_msg === 'Connecté' ? 'connecte' : 'errorMsg' ?>">
		<?= e($error_msg) ?>
	</section>
</div>

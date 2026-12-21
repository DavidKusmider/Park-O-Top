<?php
/*
	Contact form: validate the message and send it by email (SMTP settings come from .env).
	If the email can't be sent, the message is saved in a JSON file outside the web root.
*/
require_once __DIR__ . '/config.php';
// Composer packages are installed outside the web root (/var/www/vendor), see the Dockerfile
require dirname(__DIR__, 2) . '/vendor/autoload.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

function back_to_form(string $type, string $message): void {
	$_SESSION['contactFlash'] = ['type' => $type, 'message' => $message];
	header('Location: ../form.php');
	exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	back_to_form('error', 'Méthode non autorisée');
}
if (!csrf_valid()) {
	back_to_form('error', CSRF_MESSAGE);
}
// At most 5 messages per address and per hour
$wait = throttle_wait('contact:' . client_ip(), 5);
if ($wait > 0) {
	back_to_form('error', wait_message($wait, 'Vous avez envoyé beaucoup de messages'));
}

$lastName = trim($_POST['lastName'] ?? '');
$firstName = trim($_POST['firstName'] ?? '');
$email = trim($_POST['email'] ?? '');
$typeMessage = $_POST['typeMessage'] ?? '';
$subject = trim($_POST['subject'] ?? '');
$message = trim($_POST['message'] ?? '');

// Keep the values to prefill the form if there is an error
$_SESSION['contactForm'] = compact('lastName', 'firstName', 'email', 'typeMessage', 'subject', 'message');

$types = ['issue' => 'Problème', 'question' => 'Question', 'suggestion' => 'Suggestion'];
$errors = [];
if (!valid_name($firstName) || mb_strlen($firstName) > 40) {
	$errors[] = 'prénom invalide';
}
if (!valid_name($lastName) || mb_strlen($lastName) > 40) {
	$errors[] = 'nom invalide';
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
	$errors[] = 'email invalide';
}
if (!isset($types[$typeMessage])) {
	$errors[] = 'type de message invalide';
}
if ($subject === '' || mb_strlen($subject) > 40) {
	$errors[] = 'sujet vide ou trop long (40 caractères maximum)';
}
if ($message === '' || mb_strlen($message) > 500) {
	$errors[] = 'message vide ou trop long (500 caractères maximum)';
}
if ($errors) {
	back_to_form('error', 'Champs invalides : ' . implode(', ', $errors));
}

throttle_hit('contact:' . client_ip(), 3600);
$dateContact = date('Y-m-d');
$sent = false;

if (env('SMTP_HOST') !== '' && env('SMTP_USER') !== '' && env('CONTACT_RECIPIENT') !== '') {
	$mail = new PHPMailer(true);
	try {
		$mail->isSMTP();
		$mail->Host = env('SMTP_HOST');
		$mail->SMTPAuth = true;
		$mail->Username = env('SMTP_USER');
		$mail->Password = env('SMTP_PASSWORD');
		$mail->Port = (int) env('SMTP_PORT', '465');
		$mail->SMTPSecure = $mail->Port === 465 ? PHPMailer::ENCRYPTION_SMTPS : PHPMailer::ENCRYPTION_STARTTLS;
		$mail->CharSet = PHPMailer::CHARSET_UTF8;

		$mail->setFrom(env('SMTP_FROM', env('SMTP_USER')), "Park'O Top");
		// The message goes to the team only; answering the email answers the visitor
		$mail->addAddress(env('CONTACT_RECIPIENT'));
		$mail->addReplyTo($email, "$firstName $lastName");

		$mail->isHTML(true);
		$mail->Subject = "Park'O Top : " . $types[$typeMessage] . ' - ' . $subject;
		$mail->Body = '<h1>' . e($subject) . '</h1><p>' . nl2br(e($message)) . '</p>'
			. '<p>Message envoyé par ' . e("$firstName $lastName") . ' le ' . $dateContact . '. Pour le contacter : ' . e($email) . '</p>';
		$mail->AltBody = "$subject\n\n$message\n\n$firstName $lastName ($email), $dateContact";

		$mail->send();
		$sent = true;
	} catch (Exception $ex) {
		error_log('Contact email not sent: ' . $mail->ErrorInfo);
	}
}

if (!$sent) {
	// Fallback: keep the message in a file that is not served by Apache
	$file = env('CONTACT_FALLBACK_FILE', '/var/www/storage/contact-messages.json');
	$messages = is_file($file) ? (json_decode((string) file_get_contents($file), true) ?: []) : [];
	$messages[] = compact('lastName', 'firstName', 'dateContact', 'email', 'typeMessage', 'subject', 'message');
	if (@file_put_contents($file, json_encode($messages, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX) === false) {
		error_log("Contact message could not be saved in $file");
		back_to_form('error', "Votre message n'a pas pu être envoyé, réessayez plus tard.");
	}
}

unset($_SESSION['contactForm']);
back_to_form('success', "Merci pour votre confiance $firstName $lastName ! Votre message est transmis à nos équipes qui vous contacteront dans les plus brefs délais.");

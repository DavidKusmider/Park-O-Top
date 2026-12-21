<?php
/*
	Park'O Top logo drawn in SVG (same shapes as assets/img/logo3.png), so that its parts can be animated:
	the white lines are drawn like road markings, the red stripes slide like a barrier.
	The animation is in assets/css/app.css (.logo-anim).
*/
function logo_svg(string $id): string {
	$clip = 'logo-bowl-' . preg_replace('/[^a-z0-9-]/i', '', $id);
	$stripes = '';
	for ($c = -1100; $c <= 1100; $c += 125) {
		$stripes .= '<line x1="' . $c . '" y1="0" x2="' . ($c + 1200) . '" y2="1200"/>';
	}
	$bars = '';
	foreach ([380, 468.5, 557, 645.5, 734, 822.5, 911] as $i => $y) {
		$bars .= '<rect class="logo-anim__line" style="--i:' . (6 - $i) . '" x="160" y="' . $y . '" width="243" height="45"/>';
	}
	return '<svg class="logo-anim" viewBox="0 54 968 968" aria-hidden="true" focusable="false">'
		. '<defs><clipPath id="' . $clip . '"><path clip-rule="evenodd" d="M403 115H515A303 303 0 0 1 515 721H438V336H403ZM587 415A82 82 0 1 0 423 415A82 82 0 1 0 587 415Z"/></clipPath></defs>'
		. '<rect x="0" y="54" width="968" height="968" rx="140" fill="#000"/>'
		. '<g fill="#ff0000">'
		. '<rect class="logo-anim__bar" style="--i:0" x="160" y="115" width="243" height="45"/>'
		. '<rect class="logo-anim__bar" style="--i:1" x="160" y="203" width="243" height="45"/>'
		. '<rect class="logo-anim__bar" style="--i:2" x="160" y="291" width="243" height="45"/>'
		. '</g>'
		. '<g clip-path="url(#' . $clip . ')"><g class="logo-anim__stripes" stroke="#ff0000" stroke-width="45">' . $stripes . '</g></g>'
		. '<g fill="#fff">' . $bars . '</g>'
		. '</svg>';
}

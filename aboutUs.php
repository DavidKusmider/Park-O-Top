<?php
require_once __DIR__ . '/PHP/config.php';
$pageTitle = 'Qui sommes-nous';

// [initials, name, bio, LinkedIn, photo (optional)]
$team = [
	['RB', 'Romain Barré', "Étudiant en 1re année en école d'ingénieur à CY Tech Cergy. Autonome et travailleur, j'ambitionne d'améliorer et d'approfondir mes connaissances et compétences grâce aux différents projets que je mène pendant ma scolarité et mon temps libre.", 'https://www.linkedin.com/in/romain-barr%C3%A9-a2892b253/'],
	['YE', 'Yann Etrillard', "Étudiant en 1re année en école d'ingénieur à CY Tech Cergy. Passionné par l'informatique et les hautes technologies, je cherche constamment à acquérir de nouvelles compétences dans des domaines variés.", 'https://www.linkedin.com/in/yann-etrillard/'],
	['DK', 'David Kusmider', "Étudiant en 1re année en école d'ingénieur à CY Tech Cergy et stagiaire chez CS SZWEDO. Je suis capable d'analyser, d'identifier les problèmes et de mettre en œuvre des solutions correctives en utilisant les techniques d'ingénierie acquises dans le cadre des cours et des projets. Je vise à devenir expert en cybersécurité.", 'https://www.linkedin.com/in/david-kusmider-b54304253/', 'assets/img/team/david-kusmider.jpg'],
	['RM', 'Robin Meneust', "Élève ingénieur en informatique en 1re année. L'informatique, et plus particulièrement le développement, me passionne par son large champ d'applications. Je veux continuer à utiliser et à approfondir mes compétences dans ce domaine.", 'https://www.linkedin.com/in/robin-meneust/'],
	['BR', 'Baptiste Ruellan', "Étudiant en 1re année en école d'ingénieur à CY Tech Cergy. Fan d'informatique et plus particulièrement de développement, j'ai tendance à me lancer dans des projets triviaux plutôt que dans des choses plus instructives.", ''],
];
?>
<!DOCTYPE html>
<html lang="fr">
<head>
	<?php include_once("head.php"); ?>
</head>

<body>
	<?php include_once("Header.php"); ?>

	<section class="page-hero about-hero">
		<div class="container">
			<span class="eyebrow">L'équipe</span>
			<h1>Trouver une place, sans tourner en rond.</h1>
			<p>Park'O Top est né d'un constat simple : on perd trop de temps à chercher où se garer. Cinq étudiants de CY Tech ont décidé d'y remédier.</p>
			<div class="about-hero__actions">
				<a class="btn btn--solid" style="--clr: var(--clr-red)" href="index.php"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i> Essayer la carte</a>
				<a class="btn" style="--clr: #fff; --notch-bg: var(--asphalt)" href="#team"><i class="fa-solid fa-people-group" aria-hidden="true"></i> Rencontrer l'équipe</a>
			</div>
		</div>
	</section>

	<main id="main" class="container page about">
		<section class="about-intro">
			<div>
				<span class="eyebrow">Notre histoire</span>
				<h2>Un projet d'école devenu une vraie appli</h2>
				<p>Park'O Top a commencé comme projet de première année à CY Tech Cergy. L'idée : réunir sur une seule carte les parkings publics, leurs places, leurs horaires et leurs moyens de paiement, puis garder la trace de ses stationnements pour mieux maîtriser son budget.</p>
				<p>Les données viennent d'OpenStreetMap, la carte collaborative mondiale : chaque parking ajouté par la communauté apparaît ici.</p>
			</div>
			<dl class="about-stats">
				<div><dt>Développeurs</dt><dd data-count="5">5</dd></div>
				<div><dt>École</dt><dd>CY Tech</dd></div>
				<div><dt>Premier lancement</dt><dd data-count="2023">2023</dd></div>
				<div><dt>Clé API pour la carte</dt><dd data-count="0">0</dd></div>
			</dl>
		</section>

		<section class="about-section" aria-labelledby="featuresTitle">
			<span class="eyebrow">Ce que fait Park'O Top</span>
			<h2 id="featuresTitle">Tout pour se garer l'esprit tranquille</h2>
			<div class="feature-grid">
				<article class="feature" style="--clr: var(--clr-red)"><i class="fa-solid fa-square-parking" aria-hidden="true"></i><h3>Parkings proches</h3><p>Autour de vous ou d'une adresse, triés par distance, taille ou prix.</p></article>
				<article class="feature" style="--clr: var(--clr-green)"><i class="fa-solid fa-gauge-high" aria-hidden="true"></i><h3>Places libres</h3><p>Une estimation de l'occupation selon l'activité du quartier.</p></article>
				<article class="feature" style="--clr: var(--clr-blue)"><i class="fa-solid fa-route" aria-hidden="true"></i><h3>Itinéraires</h3><p>Deux trajets au choix, avec les étapes en français.</p></article>
				<article class="feature" style="--clr: var(--clr-amber)"><i class="fa-solid fa-stopwatch" aria-hidden="true"></i><h3>Minuteur</h3><p>Un rappel avant la fin de votre ticket, pour éviter l'amende.</p></article>
				<article class="feature" style="--clr: var(--clr-violet)"><i class="fa-solid fa-star" aria-hidden="true"></i><h3>Favoris</h3><p>Vos parkings habituels à un clic, sur tous vos appareils.</p></article>
				<article class="feature" style="--clr: var(--clr-red)"><i class="fa-solid fa-piggy-bank" aria-hidden="true"></i><h3>Budget</h3><p>Historique, graphiques, prévisions et export CSV de vos dépenses.</p></article>
			</div>
		</section>

		<section class="about-section" aria-labelledby="timelineTitle">
			<span class="eyebrow">Le parcours</span>
			<h2 id="timelineTitle">D'une idée à la route</h2>
			<ol class="timeline">
				<li><span class="timeline__date">2023</span><h3>Le projet de première année</h3><p>Première version : recherche de parkings, carte et historique des visites.</p></li>
				<li><span class="timeline__date">2023</span><h3>Statistiques et prévisions</h3><p>Graphiques des dépenses et prévision des mois à venir.</p></li>
				<li><span class="timeline__date">Aujourd'hui</span><h3>La nouvelle version</h3><p>Nouveau design, carte OpenStreetMap sans clé, favoris, minuteur, budget et compte modifiable.</p></li>
			</ol>
		</section>

		<section class="about-section" id="team" aria-labelledby="teamTitle">
			<span class="eyebrow">L'équipe</span>
			<h2 id="teamTitle">Cinq développeurs, une seule place de parking</h2>
			<p class="muted">Touchez une carte pour découvrir son profil.</p>
			<div class="team-grid">
				<?php foreach ($team as $i => $member): [$initials, $name, $bio, $linkedin] = $member; $photo = $member[4] ?? ''; ?>
				<article class="flip-card" id="member-<?= $i ?>">
					<div class="flip-card__inner">
						<div class="flip-card__face flip-card__front card">
							<?php if ($photo !== ''): ?>
							<img class="avatar avatar--photo" src="./<?= e($photo) ?>" alt="Photo de <?= e($name) ?>" width="72" height="72" loading="lazy">
							<?php else: ?>
							<span class="avatar" aria-hidden="true"><?= e($initials) ?></span>
							<?php endif; ?>
							<h3><?= e($name) ?></h3>
							<p class="role">Développeur · CY Tech</p>
							<button type="button" class="btn btn--sm" style="--clr: var(--clr-neutral)" data-flip aria-expanded="false" aria-controls="member-<?= $i ?>-back"><i class="fa-solid fa-rotate" aria-hidden="true"></i> Voir le profil</button>
						</div>
						<div class="flip-card__face flip-card__back card" id="member-<?= $i ?>-back" inert>
							<h3><?= e($name) ?></h3>
							<p><?= e($bio) ?></p>
							<div class="flip-card__actions">
								<?php if ($linkedin !== ''): ?>
								<a class="btn btn--sm" style="--clr: var(--clr-blue)" href="<?= e($linkedin) ?>" target="_blank" rel="noopener"><i class="fa-brands fa-linkedin" aria-hidden="true"></i> LinkedIn</a>
								<?php endif; ?>
								<button type="button" class="icon-btn" data-flip aria-label="Retourner la carte de <?= e($name) ?>"><i class="fa-solid fa-rotate-left"></i></button>
							</div>
						</div>
					</div>
				</article>
				<?php endforeach; ?>
			</div>
		</section>

		<section class="about-section" aria-labelledby="stackTitle">
			<span class="eyebrow">Sous le capot</span>
			<h2 id="stackTitle">Des outils libres et éprouvés</h2>
			<ul class="stack-strip">
				<li><i class="fa-brands fa-php" aria-hidden="true"></i> PHP</li>
				<li><i class="fa-solid fa-database" aria-hidden="true"></i> MySQL</li>
				<li><i class="fa-brands fa-js" aria-hidden="true"></i> JavaScript</li>
				<li><i class="fa-solid fa-map" aria-hidden="true"></i> Google Maps</li>
				<li><i class="fa-solid fa-earth-europe" aria-hidden="true"></i> OpenStreetMap</li>
				<li><i class="fa-solid fa-chart-line" aria-hidden="true"></i> Chart.js</li>
				<li><i class="fa-brands fa-docker" aria-hidden="true"></i> Docker</li>
			</ul>
		</section>

		<section class="card about-cta">
			<div>
				<h2>Une idée, un bug, un parking oublié ?</h2>
				<p class="muted">Écrivez-nous : chaque message est lu par l'équipe.</p>
			</div>
			<a class="btn btn--solid" style="--clr: var(--clr-red)" href="form.php"><i class="fa-solid fa-envelope" aria-hidden="true"></i> Nous contacter</a>
		</section>
	</main>

	<?php include_once("Footer.php"); ?>

	<script nonce="<?= csp_nonce() ?>">
		// Flip a team card (the hidden side is inert, so keyboard users never land on it)
		document.querySelectorAll('.flip-card').forEach((card) => {
			const front = card.querySelector('.flip-card__front');
			const back = card.querySelector('.flip-card__back');
			const open = card.querySelector('.flip-card__front [data-flip]');
			card.querySelectorAll('[data-flip]').forEach((button) => button.addEventListener('click', () => {
				const flipped = card.classList.toggle('is-flipped');
				front.inert = flipped;
				back.inert = !flipped;
				open.setAttribute('aria-expanded', String(flipped));
				(flipped ? back.querySelector('[data-flip]') : open).focus({ preventScroll: true });
			}));
		});
	</script>
</body>
</html>

<?php
require_once __DIR__ . '/PHP/config.php';
$pageTitle = 'Qui sommes-nous';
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
			<span class="eyebrow">L'équipe</span>
			<h1>Qui sommes-nous</h1>
			<p>Park'O Top est un projet d'étudiants ingénieurs de CY Tech Cergy.</p>
		</div>
	</section>

	<main id="main" class="container page">
		<div class="team-grid">
			<article class="card team-card">
				<span class="avatar" aria-hidden="true">RB</span>
				<h2>Romain Barré</h2>
				<p class="role">Développeur</p>
				<p>Etudiant en 1ère année en école d'ingénieur à CY TECH Cergy. Autonome et travailleur, j'ambitionne à améliorer et à approfondir mes connaissances et compétences par l'intermédiaire- des différents projets que je peux mener durant ma scolarité et mon temps libre.</p>
				<a class="btn btn--sm" style="--clr: var(--clr-blue)" href="https://www.linkedin.com/in/romain-barr%C3%A9-a2892b253/" target="_blank" rel="noopener"><i class="fa-brands fa-linkedin" aria-hidden="true"></i> LinkedIn</a>
			</article>
			<article class="card team-card">
				<span class="avatar" aria-hidden="true">YE</span>
				<h2>Yann Etrillard</h2>
				<p class="role">Développeur</p>
				<p>Etudiant en 1ère année en école d'ingénieur à CY TECH Cergy. Passionné par le domaine de l'Informatique et des hautes technologiques, je cherche constamment à acquérir de nouvelles compétences dans des domaines variés.</p>
				<a class="btn btn--sm" style="--clr: var(--clr-blue)" href="https://www.linkedin.com/in/yann-etrillard/" target="_blank" rel="noopener"><i class="fa-brands fa-linkedin" aria-hidden="true"></i> LinkedIn</a>
			</article>
			<article class="card team-card">
				<span class="avatar" aria-hidden="true">DK</span>
				<h2>David KUSMIDER</h2>
				<p class="role">Développeur</p>
				<p>Etudiant en 1ère année en école d'ingénieur à CY TECH Cergy et stagiaire chez CS SZWEDO. Je suis capable d'analyser, d'identifier les problèmes et de mettre en œuvre des solutions correctives en utilisant les techniques d'ingénierie acquises dans le cadre des cours et des projets. Je vise à devenir un expert en cybersécurité.</p>
				<a class="btn btn--sm" style="--clr: var(--clr-blue)" href="https://www.linkedin.com/in/david-kusmider-b54304253/" target="_blank" rel="noopener"><i class="fa-brands fa-linkedin" aria-hidden="true"></i> LinkedIn</a>
			</article>
			<article class="card team-card">
				<span class="avatar" aria-hidden="true">RM</span>
				<h2>Robin MENEUST</h2>
				<p class="role">Développeur</p>
				<p>Elève ingénieur en informatique en 1re année. L'informatique, et plus particulièrement le développement, me passionne de par son large champ d'applications. Je veux donc continuer à utiliser et approfondir mes compétences dans ce domaine</p>
				<a class="btn btn--sm" style="--clr: var(--clr-blue)" href="https://www.linkedin.com/in/robin-meneust/" target="_blank" rel="noopener"><i class="fa-brands fa-linkedin" aria-hidden="true"></i> LinkedIn</a>
			</article>
			<article class="card team-card">
				<span class="avatar" aria-hidden="true">BR</span>
				<h2>Baptiste RUELLAN</h2>
				<p class="role">Développeur</p>
				<p>Etudiant en 1ère année en école d'ingénieur à CY TECH Cergy. Fan d'informatique et plus particulièrement de développement, j'ai tendance à me lancer dans des projets triviaux plutôt que de faires des choses plus instructives.</p>
			</article>
		</div>
	</main>

	<?php include_once("Footer.php"); ?>
</body>
</html>

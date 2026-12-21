<?php
require_once __DIR__ . '/PHP/config.php';
require_once __DIR__ . '/PHP/logo.php';

// Current page, to highlight its link
$currentPage = basename($_SERVER['SCRIPT_NAME'] ?? '');
$sections = [
  'map' => ['index.php'],
  'history' => ['history.php', 'fullHistory.php', 'addToHistory.php'],
  'graphs' => ['userGraphs.php'],
  'predict' => ['predictExpenses.php'],
  'contact' => ['form.php'],
  'team' => ['aboutUs.php'],
  'profile' => ['profile.php'],
];
$current = function (string $section) use ($sections, $currentPage): string {
  return in_array($currentPage, $sections[$section], true) ? ' aria-current="page"' : '';
};

if (is_logged_in()) {
  $links = [
    ['map', 'index.php', 'fa-map-location-dot', 'Carte'],
    ['history', 'history.php', 'fa-clock-rotate-left', 'Historique'],
    ['graphs', 'userGraphs.php', 'fa-chart-column', 'Graphiques'],
    ['predict', 'predictExpenses.php', 'fa-wand-magic-sparkles', 'Prévisions'],
  ];
} else {
  $links = [
    ['map', 'index.php', 'fa-map-location-dot', 'Carte'],
    ['team', 'aboutUs.php', 'fa-people-group', 'L\'équipe'],
    ['contact', 'form.php', 'fa-envelope', 'Contact'],
  ];
}
?>

<a class="visually-hidden" href="#main">Aller au contenu</a>
<header class="site-header">
  <div class="container site-header__inner">
    <a class="brand" href="./index.php" aria-label="Park'O Top, accueil">
      <?= logo_svg('header') ?>
      <span>PARK'O TOP</span>
    </a>

    <nav class="site-nav" aria-label="Navigation principale">
      <?php foreach ($links as [$section, $href, $icon, $label]): ?>
        <a href="./<?= $href ?>"<?= $current($section) ?>><i class="fa-solid <?= $icon ?>" aria-hidden="true"></i><span><?= e($label) ?></span></a>
      <?php endforeach; ?>
    </nav>

    <?php if ($currentPage !== 'index.php'): ?>
    <form class="search-bar" id="search-address-form" action="index.php" method="get" role="search">
      <div class="search-input">
        <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
        <label for="search-address-text" class="visually-hidden">Chercher un parking près d'une adresse</label>
        <input class="input" id="search-address-text" name="q" type="search" maxlength="200" placeholder="Chercher un parking près de…" value="<?= e($_GET['q'] ?? '') ?>">
      </div>
    </form>
    <?php endif; ?>

    <div class="header-actions">
      <?php if ($currentPage !== 'index.php'): ?>
        <a class="icon-btn header-search-link" href="./index.php" aria-label="Chercher un parking"><i class="fa-solid fa-magnifying-glass"></i></a>
      <?php endif; ?>
      <button type="button" class="icon-btn" id="themeToggle" aria-pressed="false" aria-label="Activer le mode sombre"><i class="fa-solid fa-moon"></i></button>

      <?php if (is_logged_in()): ?>
        <div class="account">
          <button type="button" class="avatar-btn" id="user_logo" aria-haspopup="true" aria-expanded="false" aria-controls="subMenu">
            <img src="./assets/img/user_picture.jpg" alt="" />
            <span class="avatar-name"><?= e($_SESSION['VAR_profil']['firstName']) ?></span>
            <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>
          </button>

          <div class="account-menu" id="subMenu">
            <div class="account-menu__user">
              <strong><?= e($_SESSION['VAR_profil']['firstName'] . ' ' . $_SESSION['VAR_profil']['lastName']) ?></strong>
              <span><?= e($_SESSION['VAR_profil']['email']) ?></span>
            </div>
            <a href="./profile.php"><i class="fa-solid fa-user-gear"></i>Mon compte</a>
            <a href="./fullHistory.php"><i class="fa-solid fa-list"></i>Toutes mes visites</a>
            <a href="./form.php"><i class="fa-solid fa-life-ring"></i>Support</a>
            <a href="./aboutUs.php"><i class="fa-solid fa-people-group"></i>L'équipe</a>
            <form action="PHP/signOut.php" method="post"><?= csrf_field() ?>
              <button type="submit" id="disconnectButton"><i class="fa-solid fa-right-from-bracket"></i>Se déconnecter</button>
            </form>
          </div>
        </div>
      <?php else: ?>
        <a href="registerLogin.php" id="connectButton" class="btn btn--sm" style="--clr: var(--clr-red)">Se connecter</a>
      <?php endif; ?>
    </div>
  </div>
</header>

<?php if (is_logged_in()): ?>
<nav class="tabbar" aria-label="Navigation principale (mobile)">
  <?php foreach ($links as [$section, $href, $icon, $label]): ?>
    <a href="./<?= $href ?>"<?= $current($section) ?>><i class="fa-solid <?= $icon ?>" aria-hidden="true"></i><?= e($label) ?></a>
  <?php endforeach; ?>
</nav>
<?php endif; ?>

<?php if (!empty($_GET['message']) || !empty($_GET['ok'])) include __DIR__ . '/PHP/errorMessage.php'; ?>

<?php require_once __DIR__ . '/PHP/config.php'; ?>

<a class="visually-hidden" href="#main">Aller au contenu</a>
<header class="site-header">
  <div class="container site-header__inner">
    <a class="brand" href="./index.php" aria-label="Park'O Top, accueil">
      <img src="./assets/img/logo3.png" alt="" />
      <span>PARK'O TOP</span>
    </a>

    <form class="search-bar" id="search-address-form" action="index.php" method="get" role="search">
      <label for="search-address-text" class="visually-hidden">Adresse ou ville</label>
      <input class="input" id="search-address-text" name="q" type="search" maxlength="200" placeholder="Une adresse, une ville…" value="<?= e($_GET['q'] ?? '') ?>">
      <button type="submit" class="btn" style="--clr: var(--clr-blue)"><i class="fa-solid fa-magnifying-glass"></i><span class="visually-hidden">Rechercher</span></button>
    </form>

    <div class="header-actions">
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
            <a href="./profile.php"><i class="fa-solid fa-user"></i>Profil</a>
            <a href="./history.php"><i class="fa-solid fa-clock-rotate-left"></i>Historique</a>
            <a href="./form.php"><i class="fa-solid fa-life-ring"></i>Support</a>
            <form action="PHP/signOut.php" method="post">
              <button type="submit" id="disconnectButton"><i class="fa-solid fa-right-from-bracket"></i>Se déconnecter</button>
            </form>
          </div>
        </div>
      <?php else: ?>
        <a href="registerLogin.php" id="connectButton" class="btn" style="--clr: var(--clr-red)">Se connecter</a>
      <?php endif; ?>
    </div>
  </div>
</header>

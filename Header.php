<?php require_once __DIR__ . '/PHP/config.php'; ?>

<header>
  <div class="logo">
    <a href="./index.php">PARK'O TOP</a>
  </div>

  <div class="search-bar">
    <form id="search-address-form" action="index.php" method="get">
      <input id="search-address-text" name="q" type="text" maxlength="200" placeholder="Rechercher sur Park'O Top" value="<?= e($_GET['q'] ?? '') ?>">
      <span class="detailsButtons search-button" style="--clr:#1e9bff"><input type="submit" value="Rechercher"><i></i></span>
    </form>
  </div>

  <div class="account">
    <?php if (is_logged_in()): ?>
      <a href="#" onclick="toggleMenu(); return false;">
        <img id="user_logo" src="./assets/img/user_picture.jpg" alt="Menu du compte" />
      </a>

      <div class="sub-menu-wrap" id="subMenu">
        <div class="sub-menu">
          <div class="user-info">
            <img src="./assets/img/user_picture.jpg" alt="" />
            <h2><?= e($_SESSION['VAR_profil']['firstName'] . ' ' . $_SESSION['VAR_profil']['lastName']) ?></h2>
          </div>
          <hr/>

          <a href="./profile.php" class="sub-menu-link">
            <img src="./assets/img/edit.png" alt="">
            <p>Profil</p>
            <span class="arrow">></span>
          </a>
          <a href="./history.php" class="sub-menu-link">
            <img src="./assets/img/history_icon.png" alt="">
            <p>Historique</p>
            <span class="arrow">></span>
          </a>
          <a href="./form.php" class="sub-menu-link">
            <img src="./assets/img/support_icon.png" alt="">
            <p>Support</p>
            <span class="arrow">></span>
          </a>
          <form action="PHP/signOut.php" method="post" class="sub-menu-link">
            <button type="submit" style="--clr:#ff1867" id="disconnectButton" class="detailsButtons"><span>Se Déconnecter</span><i></i></button>
          </form>
        </div>
      </div>
    <?php else: ?>
      <a href="registerLogin.php" style="--clr:#6eff3e" id="connectButton" class="detailsButtons"><span>Se connecter</span><i></i></a>
    <?php endif; ?>
  </div>

<script>
  function toggleMenu() {
    document.getElementById("subMenu").classList.toggle("open-menu");
  }
</script>
</header>

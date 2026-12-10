import { world, system, EquipmentSlot, EntityComponentTypes } from "@minecraft/server";

// 1. Poderes de Set Completo y Armadura del Didacta (cada 1 segundo)
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    const eq = player.getComponent(EntityComponentTypes.Equippable);
    if (!eq) continue;

    const head = eq.getEquipment(EquipmentSlot.Head)?.typeId;
    const chest = eq.getEquipment(EquipmentSlot.Chest)?.typeId;
    const legs = eq.getEquipment(EquipmentSlot.Legs)?.typeId;
    const feet = eq.getEquipment(EquipmentSlot.Feet)?.typeId;

    // Verificar Armadura del Didacta
    const isDidact =
      head === "encerrona:didact_helmet" &&
      chest === "encerrona:didact_chestplate" &&
      legs === "encerrona:didact_leggings" &&
      feet === "encerrona:didact_boots";

    if (isDidact) {
      // Vuelo e Inmunidad total (Halo 4)
      player.runCommand("ability @s mayfly true");
      const negativeEffects = ["poison", "wither", "nausea", "blindness", "slowness", "weakness", "fatal_poison"];
      for (const eff of negativeEffects) player.removeEffect(eff);
      player.addEffect("resistance", 40, { amplifier: 2, showParticles: false });

      // Pulso Gravitatorio al agacharse
      if (player.isSneaking) {
        const nearby = player.dimension.getEntities({
          location: player.location,
          maxDistance: 8,
          excludeNames: [player.name]
        });
        for (const mob of nearby) {
          const dx = mob.location.x - player.location.x;
          const dz = mob.location.z - player.location.z;
          mob.applyKnockback(dx, dz, 2.5, 1.2);
          mob.addEffect("levitation", 40, { amplifier: 1 });
        }
      }
      continue;
    } else {
      // Quitar vuelo en supervivencia si no lleva la Armadura del Didacta
      if (player.getGameMode() === "survival") {
        player.runCommand("ability @s mayfly false");
      }
    }

    // Sets de los 7 Tiers
    const setCheck = (tier) =>
      head === `encerrona:${tier}_helmet` &&
      chest === `encerrona:${tier}_chestplate` &&
      legs === `encerrona:${tier}_leggings` &&
      feet === `encerrona:${tier}_boots`;

    if (setCheck("ferrite")) player.addEffect("haste", 40, { amplifier: 0, showParticles: false });
    if (setCheck("cobalt")) player.addEffect("speed", 40, { amplifier: 0, showParticles: false });
    if (setCheck("titanium")) player.addEffect("resistance", 40, { amplifier: 0, showParticles: false });
    if (setCheck("plasmium")) {
      player.addEffect("strength", 40, { amplifier: 0, showParticles: false });
      player.addEffect("night_vision", 240, { amplifier: 0, showParticles: false });
    }
    if (setCheck("promethean")) {
      player.addEffect("regeneration", 40, { amplifier: 0, showParticles: false });
      player.addEffect("fire_resistance", 40, { amplifier: 0, showParticles: false });
    }
    if (setCheck("forerunner_core")) {
      player.addEffect("jump_boost", 40, { amplifier: 1, showParticles: false });
      player.addEffect("absorption", 40, { amplifier: 1, showParticles: false });
    }
    if (setCheck("dark_aetherium")) {
      player.addEffect("strength", 40, { amplifier: 1, showParticles: false });
      player.addEffect("resistance", 40, { amplifier: 1, showParticles: false });
      player.addEffect("slow_falling", 40, { amplifier: 0, showParticles: false });
    }
  }
}, 20);

// 2. Carne de Grift aplica Náusea al comerla
world.afterEvents.itemCompleteUse.subscribe((ev) => {
  if (ev.itemStack.typeId === "encerrona:grift_meat") {
    ev.source.addEffect("nausea", 200, { amplifier: 1 });
  }
});

// 3. Gravemind: Sistema de 3 Fases basado en vida restante
world.afterEvents.entityHurt.subscribe((ev) => {
  const boss = ev.hurtEntity;
  if (boss.typeId !== "encerrona:gravemind") return;

  const health = boss.getComponent(EntityComponentTypes.Health);
  if (!health) return;
  const pct = health.currentValue / health.effectiveMax;

  // Fase 2 (menos del 66% de vida): Invoca enjambre de Infección y gana Fuerza
  if (pct <= 0.66 && !boss.hasTag("phase2")) {
    boss.addTag("phase2");
    boss.dimension.runCommand(`tellraw @a {"rawtext":[{"text":"§2[Gravemind] §r¡Tu carne alimentará la mente colmena! (Fase 2)"}]}`);
    for (let i = 0; i < 4; i++) {
      boss.dimension.spawnEntity("encerrona:flood_infection", boss.location);
    }
    boss.addEffect("strength", 9999, { amplifier: 1 });
  }

  // Fase 3 (menos del 33% de vida): Invoca Formas de Combate y aplica ceguera/veneno en área
  if (pct <= 0.33 && !boss.hasTag("phase3")) {
    boss.addTag("phase3");
    boss.dimension.runCommand(`tellraw @a {"rawtext":[{"text":"§4[Gravemind] §r¡Soy un monumento a todos tus pecados! (Fase 3)"}]}`);
    for (let i = 0; i < 2; i++) {
      boss.dimension.spawnEntity("encerrona:flood_combat", boss.location);
    }
    boss.addEffect("resistance", 9999, { amplifier: 1 });
    boss.dimension.runCommand(`effect @a[r=15] poison 8 1`);
  }
});
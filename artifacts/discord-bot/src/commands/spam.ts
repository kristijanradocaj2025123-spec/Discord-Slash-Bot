import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  InteractionContextType,
  ApplicationIntegrationType,
  DiscordAPIError,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
} from "discord.js";
import { spamSessions } from "../spam-sessions.js";
import { dmSpamMessages } from "../dm-spam-messages.js";

// Only truly fatal: channel no longer exists. Permission errors are skipped, not fatal.
const FATAL_CODES = new Set([
  10003, // Unknown channel — deleted, pointless to retry
]);

function isFatal(err: unknown): boolean {
  if (err instanceof DiscordAPIError) return FATAL_CODES.has(Number(err.code));
  return false;
}

function makeDmButton(label = "📨 Pošalji 5 poruka"): ActionRowBuilder<ButtonBuilder> {
  const btn = new ButtonBuilder()
    .setCustomId("dm_spam_5")
    .setLabel(label)
    .setStyle(ButtonStyle.Primary);
  return new ActionRowBuilder<ButtonBuilder>().addComponents(btn);
}

export const data = new SlashCommandBuilder()
  .setName("spam")
  .setDescription("Start or stop spamming a message")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addSubcommand((sub) =>
    sub
      .setName("start")
      .setDescription("Start spamming a message in this chat")
      .addStringOption((o) =>
        o.setName("message").setDescription("The message to spam").setRequired(true)
      )
      .addNumberOption((o) =>
        o
          .setName("delay")
          .setDescription("Seconds between each message (0 = max speed, default: 1)")
          .setMinValue(0)
          .setRequired(false)
      )
  )
  .addSubcommand((sub) =>
    sub.setName("stop").setDescription("Stop your active spam session")
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();

  // ── STOP ──────────────────────────────────────────────────────────────────
  if (sub === "stop") {
    const session = spamSessions.get(interaction.user.id);
    if (!session) {
      await interaction.reply({ content: "❌ Nemaš aktivnu spam sesiju.", ephemeral: true });
      return;
    }
    session.stopped = true;
    clearInterval(session.interval);
    spamSessions.delete(interaction.user.id);
    await interaction.reply({
      content: `🛑 Stopped! Poslano **${session.count}** poruka.`,
      ephemeral: true,
    });
    return;
  }

  // ── START ──────────────────────────────────────────────────────────────────
  if (spamSessions.has(interaction.user.id)) {
    await interaction.reply({ content: "❌ Već spamuje. Prvo /spam stop.", ephemeral: true });
    return;
  }

  const message = interaction.options.getString("message", true);
  const delaySec = interaction.options.getNumber("delay") ?? 1;
  const delayMs = Math.max(0, Math.round(delaySec * 1000));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ch = interaction.channel as any;
  const canChannelSend = ch && typeof ch.send === "function";

  // ── DM / no channel access → button mode ─────────────────────────────────
  // Discord doesn't allow bots to send freely in user-to-user DMs.
  // Workaround: each button click generates a fresh interaction token → 5 msgs.
  if (!canChannelSend) {
    dmSpamMessages.set(interaction.user.id, message);
    await interaction.reply({
      content: `📬 U ovom DM-u bot ne može slati slobodno — Discord blokira.\nKlikni gumb i svaki klik šalje **5 poruka** direktno ovdje!`,
      components: [makeDmButton()],
      ephemeral: true,
    });
    return;
  }

  // ── Channel mode → unlimited setInterval ─────────────────────────────────
  const session = { interval: null as unknown as NodeJS.Timeout, count: 0, stopped: false };

  const tick = async () => {
    if (session.stopped) return;
    try {
      await ch.send(message);
      session.count++;
    } catch (err) {
      if (isFatal(err)) {
        session.stopped = true;
        clearInterval(session.interval);
        spamSessions.delete(interaction.user.id);
      }
      // permission errors, rate limits → skip tick, keep going
    }
  };

  if (delayMs === 0) {
    const loop = async () => {
      while (!session.stopped) {
        await tick().catch(() => {});
      }
    };
    session.interval = setInterval(() => {}, 2_147_483_647);
    spamSessions.set(interaction.user.id, session);
    loop();
  } else {
    session.interval = setInterval(tick, delayMs);
    spamSessions.set(interaction.user.id, session);
  }

  const delayStr = delaySec === 0 ? "maksimalnom brzinom" : `svakih **${delaySec}s**`;
  await interaction.reply({
    content: `✅ Spam kreće ${delayStr} — \`/spam stop\` da zaustaviš.`,
    ephemeral: true,
  });
}

export { makeDmButton };

import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  InteractionContextType,
  ApplicationIntegrationType,
  DiscordAPIError,
} from "discord.js";
import { spamSessions } from "../spam-sessions.js";

const FATAL_CODES = new Set([
  50001, // Missing access
  50013, // Missing permissions
  10003, // Unknown channel
  50007, // Cannot send messages to this user
]);

function isFatal(err: unknown): boolean {
  if (err instanceof DiscordAPIError) return FATAL_CODES.has(Number(err.code));
  return false;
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

  // Track current send strategy — starts as channel.send or followUp,
  // automatically falls back to bot-DM when the interaction token expires (15 min).
  let useFollowUp = !canChannelSend;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let fallbackDm: any = null;

  const sendMsg = async () => {
    if (!useFollowUp) {
      await ch.send(message);
      return;
    }
    try {
      await interaction.followUp({ content: message, ephemeral: false });
    } catch {
      // Interaction token expired — switch to bot-DM fallback forever
      if (!fallbackDm) {
        fallbackDm = await interaction.user.createDM();
      }
      await fallbackDm.send(message);
    }
  };

  const session = { interval: null as unknown as NodeJS.Timeout, count: 0, stopped: false };

  const tick = async () => {
    if (session.stopped) return;
    try {
      await sendMsg();
      session.count++;
    } catch (err) {
      if (isFatal(err)) {
        session.stopped = true;
        clearInterval(session.interval);
        spamSessions.delete(interaction.user.id);
      }
      // rate limits and transient errors — skip, try next tick
    }
  };

  if (delayMs === 0) {
    const loop = async () => {
      while (!session.stopped) {
        await tick();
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

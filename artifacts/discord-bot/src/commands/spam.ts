import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  InteractionContextType,
  ApplicationIntegrationType,
  TextChannel,
  DMChannel,
  NewsChannel,
} from "discord.js";
import { spamSessions } from "../spam-sessions.js";

type SendableChannel = TextChannel | DMChannel | NewsChannel;

export const data = new SlashCommandBuilder()
  .setName("spam")
  .setDescription("Start or stop spamming a message in the current channel or DM")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addSubcommand((sub) =>
    sub
      .setName("start")
      .setDescription("Start spamming a message here")
      .addStringOption((o) =>
        o.setName("message").setDescription("The message to spam").setRequired(true)
      )
      .addNumberOption((o) =>
        o
          .setName("delay")
          .setDescription("Seconds between each message (0 = as fast as possible, default: 1)")
          .setMinValue(0)
          .setRequired(false)
      )
  )
  .addSubcommand((sub) =>
    sub.setName("stop").setDescription("Stop your active spam session")
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();

  // ── STOP ─────────────────────────────────────────────────────────────────
  if (sub === "stop") {
    const session = spamSessions.get(interaction.user.id);
    if (!session) {
      await interaction.reply({ content: "❌ You don't have an active spam session.", ephemeral: true });
      return;
    }
    session.stopped = true;
    clearInterval(session.interval);
    spamSessions.delete(interaction.user.id);
    await interaction.reply({
      content: `🛑 Stopped! Sent **${session.count}** message${session.count !== 1 ? "s" : ""}.`,
      ephemeral: true,
    });
    return;
  }

  // ── START ─────────────────────────────────────────────────────────────────
  if (spamSessions.has(interaction.user.id)) {
    await interaction.reply({
      content: "❌ Already spamming. Use `/spam stop` first.",
      ephemeral: true,
    });
    return;
  }

  const message = interaction.options.getString("message", true);
  const delaySec = interaction.options.getNumber("delay") ?? 1;
  const delayMs = Math.max(0, Math.round(delaySec * 1000));

  // In a guild, use the current channel. Outside a guild (DM via UserInstall),
  // fall back to the bot's own DM with the user — the bot always has access there.
  let channel: SendableChannel;
  if (interaction.inGuild() && interaction.channel && typeof (interaction.channel as SendableChannel).send === "function") {
    channel = interaction.channel as SendableChannel;
  } else {
    try {
      channel = await interaction.user.createDM();
    } catch {
      await interaction.reply({ content: "❌ Couldn't open a DM channel with you.", ephemeral: true });
      return;
    }
  }

  const session = {
    interval: null as unknown as NodeJS.Timeout,
    count: 0,
    stopped: false,
  };

  // For 0ms delay we use a recursive loop instead of setInterval so it runs
  // as fast as Discord allows without queuing up thousands of timers.
  if (delayMs === 0) {
    const loop = async () => {
      while (!session.stopped) {
        try {
          await channel.send(message);
          session.count++;
        } catch {
          session.stopped = true;
          spamSessions.delete(interaction.user.id);
          break;
        }
      }
    };
    // Store a dummy interval so stop() can flip the flag
    session.interval = setInterval(() => {}, 2_147_483_647);
    spamSessions.set(interaction.user.id, session);
    loop(); // fire and forget
  } else {
    session.interval = setInterval(async () => {
      if (session.stopped) return;
      try {
        await channel.send(message);
        session.count++;
      } catch {
        session.stopped = true;
        clearInterval(session.interval);
        spamSessions.delete(interaction.user.id);
      }
    }, delayMs);
    spamSessions.set(interaction.user.id, session);
  }

  const delayStr = delaySec === 0 ? "as fast as possible" : `every **${delaySec}s**`;
  await interaction.reply({
    content: `✅ Spamming ${delayStr} — run \`/spam stop\` to stop.`,
    ephemeral: true,
  });
}

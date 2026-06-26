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

const MAX_MESSAGES = 500;
const MIN_INTERVAL_SEC = 1;
const MAX_INTERVAL_SEC = 60;

export const data = new SlashCommandBuilder()
  .setName("spam")
  .setDescription("Start or stop a repeating message in the current channel/DM")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addSubcommand((sub) =>
    sub
      .setName("start")
      .setDescription("Start spamming a message here")
      .addStringOption((o) =>
        o.setName("message").setDescription("The message to repeat").setRequired(true)
      )
      .addIntegerOption((o) =>
        o
          .setName("interval")
          .setDescription(`Seconds between each message (${MIN_INTERVAL_SEC}–${MAX_INTERVAL_SEC}, default: 2)`)
          .setMinValue(MIN_INTERVAL_SEC)
          .setMaxValue(MAX_INTERVAL_SEC)
          .setRequired(false)
      )
      .addIntegerOption((o) =>
        o
          .setName("limit")
          .setDescription(`Max messages before auto-stopping (1–${MAX_MESSAGES}, default: no limit)`)
          .setMinValue(1)
          .setMaxValue(MAX_MESSAGES)
          .setRequired(false)
      )
  )
  .addSubcommand((sub) =>
    sub.setName("stop").setDescription("Stop your active spam session")
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();

  if (sub === "stop") {
    const session = spamSessions.get(interaction.user.id);
    if (!session) {
      await interaction.reply({ content: "❌ You don't have an active spam session.", ephemeral: true });
      return;
    }
    clearInterval(session.interval);
    spamSessions.delete(interaction.user.id);
    await interaction.reply({
      content: `🛑 Spam stopped. Sent **${session.count}** message${session.count !== 1 ? "s" : ""}.`,
      ephemeral: true,
    });
    return;
  }

  // start
  if (spamSessions.has(interaction.user.id)) {
    await interaction.reply({
      content: "❌ You already have a spam session running. Use `/spam stop` first.",
      ephemeral: true,
    });
    return;
  }

  const channel = interaction.channel as SendableChannel | null;
  if (!channel || typeof channel.send !== "function") {
    await interaction.reply({ content: "❌ Can't send messages in this channel.", ephemeral: true });
    return;
  }

  const message = interaction.options.getString("message", true);
  const intervalSec = interaction.options.getInteger("interval") ?? 2;
  const limit = interaction.options.getInteger("limit") ?? null;

  const session = { interval: null as unknown as NodeJS.Timeout, target: "", count: 0 };

  const tick = async () => {
    try {
      await channel.send(message);
      session.count++;
      if (limit !== null && session.count >= limit) {
        clearInterval(session.interval);
        spamSessions.delete(interaction.user.id);
        try {
          await interaction.followUp({
            content: `🛑 Limit reached — sent **${session.count}** message${session.count !== 1 ? "s" : ""}.`,
            ephemeral: true,
          });
        } catch { /* interaction expired */ }
      }
    } catch {
      clearInterval(session.interval);
      spamSessions.delete(interaction.user.id);
    }
  };

  session.interval = setInterval(tick, intervalSec * 1000);
  spamSessions.set(interaction.user.id, session);

  const limitStr = limit ? ` (stops after **${limit}** messages)` : "";
  await interaction.reply({
    content:
      `✅ Spam started!\n` +
      `📨 Sending every **${intervalSec}s**${limitStr}\n` +
      `🛑 Run \`/spam stop\` to stop.`,
    ephemeral: true,
  });
}

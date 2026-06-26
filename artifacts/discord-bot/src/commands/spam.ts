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
  .setDescription("Start or stop spamming a message")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addSubcommand((sub) =>
    sub
      .setName("start")
      .setDescription("Start spamming a message")
      .addStringOption((o) =>
        o.setName("message").setDescription("The message to spam").setRequired(true)
      )
      .addUserOption((o) =>
        o
          .setName("user")
          .setDescription("Spam this person's DM (leave empty to spam the current channel)")
          .setRequired(false)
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
  const targetUser = interaction.options.getUser("user");
  const delaySec = interaction.options.getNumber("delay") ?? 1;
  const delayMs = Math.max(0, Math.round(delaySec * 1000));

  let channel: SendableChannel;
  let targetLabel: string;

  if (targetUser) {
    // Spam someone's DM with the bot
    if (targetUser.bot) {
      await interaction.reply({ content: "❌ Can't DM bots.", ephemeral: true });
      return;
    }
    try {
      channel = await targetUser.createDM();
      targetLabel = `**${targetUser.tag}**'s DM`;
    } catch {
      await interaction.reply({ content: `❌ Couldn't open a DM with **${targetUser.tag}**.`, ephemeral: true });
      return;
    }
  } else if (interaction.inGuild() && interaction.channel && typeof (interaction.channel as SendableChannel).send === "function") {
    // Spam the current guild channel
    channel = interaction.channel as SendableChannel;
    targetLabel = `<#${interaction.channelId}>`;
  } else {
    // Outside a guild with no user — spam bot's DM with the command sender
    try {
      channel = await interaction.user.createDM();
      targetLabel = "your DM with the bot";
    } catch {
      await interaction.reply({ content: "❌ Couldn't open a DM channel.", ephemeral: true });
      return;
    }
  }

  const session = {
    interval: null as unknown as NodeJS.Timeout,
    count: 0,
    stopped: false,
  };

  if (delayMs === 0) {
    // Recursive async loop — as fast as Discord rate limits allow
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
    session.interval = setInterval(() => {}, 2_147_483_647); // dummy to hold the session
    spamSessions.set(interaction.user.id, session);
    loop();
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
    content: `✅ Spamming ${targetLabel} ${delayStr}\n🛑 Run \`/spam stop\` to stop.`,
    ephemeral: true,
  });
}

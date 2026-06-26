import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  TextChannel,
  DMChannel,
  InteractionContextType,
  ApplicationIntegrationType,
  ChannelType,
} from "discord.js";
import { spamSessions } from "../spam-sessions.js";

const MAX_MESSAGES = 500;
const MIN_INTERVAL_SEC = 1;
const MAX_INTERVAL_SEC = 60;

export const data = new SlashCommandBuilder()
  .setName("spam")
  .setDescription("Start or stop a repeating message")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addSubcommand((sub) =>
    sub
      .setName("start")
      .setDescription("Start spamming a message")
      .addStringOption((o) =>
        o.setName("message").setDescription("The message to repeat").setRequired(true)
      )
      .addUserOption((o) =>
        o.setName("user").setDescription("Send to this user's DM").setRequired(false)
      )
      .addChannelOption((o) =>
        o
          .setName("channel")
          .setDescription("Server channel to spam (defaults to current channel)")
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(false)
      )
      .addStringOption((o) =>
        o.setName("channel-id").setDescription("Channel ID — use this outside that server").setRequired(false)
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
          .setDescription(`Max messages to send before auto-stopping (1–${MAX_MESSAGES}, default: no limit)`)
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
    return handleStop(interaction);
  }
  return handleStart(interaction);
}

async function handleStop(interaction: ChatInputCommandInteraction) {
  const session = spamSessions.get(interaction.user.id);
  if (!session) {
    await interaction.reply({ content: "❌ You don't have an active spam session.", ephemeral: true });
    return;
  }
  clearInterval(session.interval);
  spamSessions.delete(interaction.user.id);
  await interaction.reply({
    content: `🛑 Spam stopped. Sent **${session.count}** message${session.count !== 1 ? "s" : ""} to ${session.target}.`,
    ephemeral: true,
  });
}

async function handleStart(interaction: ChatInputCommandInteraction) {
  if (spamSessions.has(interaction.user.id)) {
    await interaction.reply({
      content: "❌ You already have a spam session running. Use `/spam stop` first.",
      ephemeral: true,
    });
    return;
  }

  const message = interaction.options.getString("message", true);
  const targetUser = interaction.options.getUser("user");
  const intervalSec = interaction.options.getInteger("interval") ?? 2;
  const limit = interaction.options.getInteger("limit") ?? null;

  let sendFn: () => Promise<void>;
  let targetLabel: string;

  if (targetUser) {
    if (targetUser.bot) {
      await interaction.reply({ content: "❌ You can't DM bots.", ephemeral: true });
      return;
    }
    let dmChannel: DMChannel;
    try {
      dmChannel = await targetUser.createDM();
    } catch {
      await interaction.reply({ content: `❌ Couldn't open a DM with **${targetUser.tag}**.`, ephemeral: true });
      return;
    }
    targetLabel = `**${targetUser.tag}**'s DM`;
    sendFn = async () => { await dmChannel.send(message); };
  } else {
    const pickedChannel = interaction.options.getChannel("channel") as TextChannel | null;
    const channelIdRaw = interaction.options.getString("channel-id");
    let targetChannel: TextChannel | null = null;

    if (pickedChannel) {
      targetChannel = pickedChannel;
    } else if (channelIdRaw) {
      const stripped = channelIdRaw.replace(/[<#>]/g, "").trim();
      try {
        const fetched = await interaction.client.channels.fetch(stripped);
        if (!fetched || !fetched.isTextBased() || fetched.isDMBased()) {
          await interaction.reply({ content: "❌ That ID doesn't point to a server text channel.", ephemeral: true });
          return;
        }
        targetChannel = fetched as TextChannel;
      } catch {
        await interaction.reply({ content: "❌ Couldn't find a channel with that ID.", ephemeral: true });
        return;
      }
    } else if (interaction.inGuild() && interaction.channel?.isTextBased()) {
      targetChannel = interaction.channel as TextChannel;
    } else {
      await interaction.reply({
        content:
          "❌ Tell me where to spam!\n\n" +
          "• **Someone's DM:** add the `user` option\n" +
          "• **A channel (from outside):** add the `channel-id` option",
        ephemeral: true,
      });
      return;
    }

    targetLabel = `<#${targetChannel.id}>`;
    sendFn = async () => { await (targetChannel as TextChannel).send(message); };
  }

  const session = {
    interval: null as unknown as NodeJS.Timeout,
    target: targetLabel,
    count: 0,
  };

  const tick = async () => {
    try {
      await sendFn();
      session.count++;
      if (limit !== null && session.count >= limit) {
        clearInterval(session.interval);
        spamSessions.delete(interaction.user.id);
        try {
          await interaction.followUp({
            content: `🛑 Spam limit reached — sent **${session.count}** message${session.count !== 1 ? "s" : ""} to ${targetLabel}.`,
            ephemeral: true,
          });
        } catch { /* interaction may have expired */ }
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
      `✅ Spam started → ${targetLabel}\n` +
      `📨 Sending every **${intervalSec}s**${limitStr}\n` +
      `🛑 Run \`/spam stop\` to stop it.`,
    ephemeral: true,
  });
}

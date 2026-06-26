import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  TextChannel,
  ChannelType,
  InteractionContextType,
  ApplicationIntegrationType,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("say")
  .setDescription("Send a message to a channel or someone's DM")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
  .addStringOption((o) =>
    o.setName("message").setDescription("The message to send").setRequired(true)
  )
  .addUserOption((o) =>
    o
      .setName("user")
      .setDescription("Send to this person's DM instead of a channel")
      .setRequired(false)
  )
  .addChannelOption((o) =>
    o
      .setName("channel")
      .setDescription("Server channel to send to (defaults to current channel)")
      .addChannelTypes(ChannelType.GuildText)
      .setRequired(false)
  )
  .addStringOption((o) =>
    o
      .setName("channel-id")
      .setDescription("Channel ID — use this when running the command from a DM")
      .setRequired(false)
  )
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages);

export async function execute(interaction: ChatInputCommandInteraction) {
  const message = interaction.options.getString("message", true);
  const targetUser = interaction.options.getUser("user");

  // ── DM to a user ──────────────────────────────────────────────────────────
  if (targetUser) {
    if (targetUser.bot) {
      await interaction.reply({ content: "❌ You can't DM other bots.", ephemeral: true });
      return;
    }
    if (targetUser.id === interaction.client.user?.id) {
      await interaction.reply({ content: "❌ I can't DM myself!", ephemeral: true });
      return;
    }
    try {
      const dmChannel = await targetUser.createDM();
      await dmChannel.send(message);
      await interaction.reply({
        content: `✅ Message sent to **${targetUser.tag}**'s DM!`,
        ephemeral: true,
      });
    } catch {
      await interaction.reply({
        content: `❌ Couldn't DM **${targetUser.tag}** — they may have DMs disabled or blocked the bot.`,
        ephemeral: true,
      });
    }
    return;
  }

  // ── Send to a channel ─────────────────────────────────────────────────────
  const inGuild = interaction.inGuild();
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
  } else if (inGuild && interaction.channel?.isTextBased()) {
    targetChannel = interaction.channel as TextChannel;
  } else {
    await interaction.reply({
      content:
        "❌ Tell me where to send it!\n\n" +
        "• **To a person's DM:** add the `user` option\n" +
        "• **To a channel from a DM:** add the `channel-id` option (right-click a channel → Copy Channel ID)",
      ephemeral: true,
    });
    return;
  }

  try {
    await targetChannel.send(message);
    const isSame = targetChannel.id === interaction.channelId;
    await interaction.reply({
      content: isSame ? "✅ Message sent!" : `✅ Message sent to <#${targetChannel.id}>!`,
      ephemeral: true,
    });
  } catch {
    await interaction.reply({
      content: `❌ Couldn't send to <#${targetChannel.id}> — check my permissions there.`,
      ephemeral: true,
    });
  }
}

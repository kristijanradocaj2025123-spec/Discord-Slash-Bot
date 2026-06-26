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
  .setDescription("Send a message to a server channel")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
  .addStringOption((o) =>
    o.setName("message").setDescription("The message to send").setRequired(true)
  )
  .addChannelOption((o) =>
    o
      .setName("channel")
      .setDescription("Channel to send to (defaults to current channel in a server)")
      .addChannelTypes(ChannelType.GuildText)
      .setRequired(false)
  )
  .addStringOption((o) =>
    o
      .setName("channel-id")
      .setDescription("Channel ID to send to — use this when running the command from a DM")
      .setRequired(false)
  )
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages);

export async function execute(interaction: ChatInputCommandInteraction) {
  const message = interaction.options.getString("message", true);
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
      await interaction.reply({ content: "❌ Couldn't find a channel with that ID. Make sure it's correct.", ephemeral: true });
      return;
    }
  } else if (inGuild && interaction.channel?.isTextBased()) {
    targetChannel = interaction.channel as TextChannel;
  } else {
    await interaction.reply({
      content: "❌ You're using this from a DM — provide a **channel-id** so I know where to send the message.\n\nTo get a channel ID: right-click any channel in your server → **Copy Channel ID** (requires Developer Mode in Discord settings).",
      ephemeral: true,
    });
    return;
  }

  try {
    await targetChannel.send(message);
    const isSameChannel = targetChannel.id === interaction.channelId;
    await interaction.reply({
      content: isSameChannel ? "✅ Message sent!" : `✅ Message sent to <#${targetChannel.id}>!`,
      ephemeral: true,
    });
  } catch {
    await interaction.reply({
      content: `❌ Couldn't send to <#${targetChannel.id}> — make sure I have permission to post there.`,
      ephemeral: true,
    });
  }
}

import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  TextChannel,
  ChannelType,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("say")
  .setDescription("Send a message to a server channel")
  .addStringOption((o) =>
    o.setName("message").setDescription("The message to send").setRequired(true)
  )
  .addChannelOption((o) =>
    o
      .setName("channel")
      .setDescription("Channel to send to (defaults to current channel)")
      .addChannelTypes(ChannelType.GuildText)
      .setRequired(false)
  )
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages);

export async function execute(interaction: ChatInputCommandInteraction) {
  const message = interaction.options.getString("message", true);
  const targetChannel =
    (interaction.options.getChannel("channel") as TextChannel | null) ??
    (interaction.channel as TextChannel | null);

  if (!targetChannel) {
    await interaction.reply({ content: "❌ Could not find a channel to send to.", ephemeral: true });
    return;
  }

  if (!targetChannel.isTextBased()) {
    await interaction.reply({ content: "❌ That channel doesn't support text messages.", ephemeral: true });
    return;
  }

  try {
    await (targetChannel as TextChannel).send(message);
    const isSameChannel = targetChannel.id === interaction.channelId;
    await interaction.reply({
      content: isSameChannel
        ? "✅ Message sent!"
        : `✅ Message sent to ${targetChannel}!`,
      ephemeral: true,
    });
  } catch {
    await interaction.reply({
      content: `❌ Couldn't send to ${targetChannel} — make sure I have permission to post there.`,
      ephemeral: true,
    });
  }
}

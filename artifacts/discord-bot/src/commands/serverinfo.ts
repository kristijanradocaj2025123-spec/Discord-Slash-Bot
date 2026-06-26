import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  InteractionContextType,
  ApplicationIntegrationType,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("serverinfo")
  .setDescription("Shows information about the current server")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall);

export async function execute(interaction: ChatInputCommandInteraction) {
  const guild = interaction.guild;
  if (!guild) {
    await interaction.reply({ content: "❌ This command only works inside a server.", ephemeral: true });
    return;
  }

  const owner = await guild.fetchOwner();

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(guild.name)
    .setThumbnail(guild.iconURL())
    .addFields(
      { name: "👑 Owner", value: owner.user.tag, inline: true },
      { name: "👥 Members", value: guild.memberCount.toString(), inline: true },
      { name: "📅 Created", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
      { name: "💬 Channels", value: guild.channels.cache.size.toString(), inline: true },
      { name: "🎭 Roles", value: guild.roles.cache.size.toString(), inline: true },
      { name: "😀 Emojis", value: guild.emojis.cache.size.toString(), inline: true }
    )
    .setFooter({ text: `Server ID: ${guild.id}` })
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
}

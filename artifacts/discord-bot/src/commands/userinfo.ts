import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  InteractionContextType,
  ApplicationIntegrationType,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("userinfo")
  .setDescription("Shows information about a user")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addUserOption((option) =>
    option.setName("user").setDescription("The user to look up (defaults to you)").setRequired(false)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const target = interaction.options.getUser("user") ?? interaction.user;
  const member = interaction.guild?.members.cache.get(target.id);

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(target.tag)
    .setThumbnail(target.displayAvatarURL())
    .addFields(
      { name: "🆔 User ID", value: target.id, inline: true },
      { name: "🤖 Bot", value: target.bot ? "Yes" : "No", inline: true },
      { name: "📅 Account Created", value: `<t:${Math.floor(target.createdTimestamp / 1000)}:D>`, inline: true }
    );

  if (member) {
    embed.addFields(
      {
        name: "📥 Joined Server",
        value: member.joinedAt ? `<t:${Math.floor(member.joinedAt.getTime() / 1000)}:D>` : "Unknown",
        inline: true,
      },
      {
        name: "🎭 Roles",
        value: member.roles.cache.filter((r) => r.id !== interaction.guildId).map((r) => r.toString()).join(", ") || "None",
        inline: false,
      }
    );
    if (member.nickname) {
      embed.addFields({ name: "🏷️ Nickname", value: member.nickname, inline: true });
    }
  }

  embed.setTimestamp();
  await interaction.reply({ embeds: [embed] });
}

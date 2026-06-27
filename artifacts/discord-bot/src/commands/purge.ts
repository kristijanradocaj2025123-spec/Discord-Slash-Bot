import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  InteractionContextType,
  ApplicationIntegrationType,
  PermissionFlagsBits,
  TextChannel,
  NewsChannel,
  ThreadChannel,
} from "discord.js";

type BulkDeletable = TextChannel | NewsChannel | ThreadChannel;

export const data = new SlashCommandBuilder()
  .setName("purge")
  .setDescription("Obriši sve svoje poruke u ovom kanalu")
  .setContexts(InteractionContextType.Guild)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addIntegerOption((o) =>
    o
      .setName("limit")
      .setDescription("Koliko poruka skenirati (default: 1000, max: 5000)")
      .setMinValue(1)
      .setMaxValue(5000)
      .setRequired(false)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const channel = interaction.channel;
  if (!channel || !channel.isTextBased()) {
    await interaction.editReply("❌ Radi samo u text kanalima.");
    return;
  }

  const me = interaction.guild?.members.me;
  if (!me || !me.permissionsIn(channel).has(PermissionFlagsBits.ManageMessages)) {
    await interaction.editReply(
      "❌ Bot nema **Manage Messages** permisiju u ovom kanalu. Dodaj permisiju i pokušaj ponovo."
    );
    return;
  }

  const scanLimit = interaction.options.getInteger("limit") ?? 1000;
  const userId = interaction.user.id;
  const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;

  let deleted = 0;
  let scanned = 0;
  let lastId: string | undefined;

  await interaction.editReply("🔍 Skeniram poruke...");

  outer: while (scanned < scanLimit) {
    const batch = Math.min(100, scanLimit - scanned);

    const messages = await channel.messages.fetch({
      limit: batch,
      ...(lastId ? { before: lastId } : {}),
    });

    if (messages.size === 0) break;

    lastId = messages.last()?.id;
    scanned += messages.size;

    const mine = messages.filter((m) => m.author.id === userId);
    const now = Date.now();
    const recent = mine.filter((m) => now - m.createdTimestamp < TWO_WEEKS);
    const old = mine.filter((m) => now - m.createdTimestamp >= TWO_WEEKS);

    // Bulk delete recent messages (< 14 days) — fast
    if (recent.size > 0 && "bulkDelete" in channel) {
      try {
        await (channel as BulkDeletable).bulkDelete(recent, true);
        deleted += recent.size;
      } catch {
        // fallback: delete one by one if bulk fails
        for (const [, msg] of recent) {
          try { await msg.delete(); deleted++; } catch { /* skip */ }
        }
      }
    }

    // Delete old messages one by one — slow but necessary
    for (const [, msg] of old) {
      try {
        await msg.delete();
        deleted++;
      } catch { /* skip */ }
    }

    // Update progress every ~500 scanned
    if (scanned % 500 === 0 || messages.size < batch) {
      try {
        await interaction.editReply(
          `🗑️ Obrisano **${deleted}** poruka (skenirano ${scanned} / ${scanLimit})...`
        );
      } catch { /* interaction token expired after 15 min — keep going silently */ }
    }
  }

  try {
    await interaction.editReply(`✅ Gotovo! Obrisano **${deleted}** tvojih poruka (skenirano ${scanned}).`);
  } catch { /* interaction expired */ }
}

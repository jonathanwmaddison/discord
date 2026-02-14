const { Client, GatewayIntentBits, SlashCommandBuilder, REST, Routes, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
require('dotenv').config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,
  ],
});

// Number emojis for 1-10
const NUMBER_EMOJIS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];

// Store active polls: messageId -> poll data
const activePolls = new Map();

// ── Slash Commands ──────────────────────────────────────────────

const commands = [
  new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Create a poll with up to 10 options')
    .addStringOption(opt => opt.setName('question').setDescription('The poll question').setRequired(true))
    .addIntegerOption(opt => opt.setName('options').setDescription('Number of options (2-10)').setRequired(true).setMinValue(2).setMaxValue(10))
    .addStringOption(opt => opt.setName('option1').setDescription('Option 1').setRequired(true))
    .addStringOption(opt => opt.setName('option2').setDescription('Option 2').setRequired(true))
    .addStringOption(opt => opt.setName('option3').setDescription('Option 3'))
    .addStringOption(opt => opt.setName('option4').setDescription('Option 4'))
    .addStringOption(opt => opt.setName('option5').setDescription('Option 5'))
    .addStringOption(opt => opt.setName('option6').setDescription('Option 6'))
    .addStringOption(opt => opt.setName('option7').setDescription('Option 7'))
    .addStringOption(opt => opt.setName('option8').setDescription('Option 8'))
    .addStringOption(opt => opt.setName('option9').setDescription('Option 9'))
    .addStringOption(opt => opt.setName('option10').setDescription('Option 10')),

  new SlashCommandBuilder()
    .setName('quickpoll')
    .setDescription('Add [1]-[10] vote reactions to the last message (or a specific one)')
    .addIntegerOption(opt => opt.setName('tags').setDescription('Number of tags to add (1-10)').setRequired(true).setMinValue(1).setMaxValue(10))
    .addStringOption(opt => opt.setName('message_id').setDescription('Message ID to tag (defaults to last message)')),

  new SlashCommandBuilder()
    .setName('results')
    .setDescription('Show current poll results')
    .addStringOption(opt => opt.setName('message_id').setDescription('Message ID of the poll').setRequired(true)),
];

// ── Register Commands ───────────────────────────────────────────

client.once('ready', async () => {
  console.log(`✅ Logged in as ${client.user.tag}`);

  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
  try {
    await rest.put(Routes.applicationCommands(client.user.id), { body: commands.map(c => c.toJSON()) });
    console.log('✅ Slash commands registered globally');
  } catch (err) {
    console.error('Failed to register commands:', err);
  }
});

// ── Interaction Handler ─────────────────────────────────────────

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  // ── /poll ──
  if (interaction.commandName === 'poll') {
    const question = interaction.options.getString('question');
    const numOptions = interaction.options.getInteger('options');

    const options = [];
    for (let i = 1; i <= numOptions; i++) {
      const val = interaction.options.getString(`option${i}`);
      if (val) options.push(val);
    }

    if (options.length < 2) {
      return interaction.reply({ content: '❌ You need at least 2 options.', ephemeral: true });
    }

    const description = options
      .map((opt, i) => `${NUMBER_EMOJIS[i]}  **${opt}**`)
      .join('\n\n');

    const embed = new EmbedBuilder()
      .setTitle(`📊  ${question}`)
      .setDescription(description)
      .setColor(0x5865F2)
      .setFooter({ text: `React to vote • ${options.length} options • Created by ${interaction.user.displayName}` })
      .setTimestamp();

    const reply = await interaction.reply({ embeds: [embed], fetchReply: true });

    // Add reaction emojis
    for (let i = 0; i < options.length; i++) {
      await reply.react(NUMBER_EMOJIS[i]);
    }

    // Store poll data
    activePolls.set(reply.id, { question, options, creatorId: interaction.user.id });
  }

  // ── /quickpoll ──
  if (interaction.commandName === 'quickpoll') {
    const numTags = interaction.options.getInteger('tags');
    const messageId = interaction.options.getString('message_id');

    try {
      let targetMessage;
      if (messageId) {
        targetMessage = await interaction.channel.messages.fetch(messageId);
      } else {
        const messages = await interaction.channel.messages.fetch({ limit: 2 });
        // Get the most recent non-bot message (skip the command itself)
        targetMessage = messages.filter(m => !m.interaction).first();
      }

      if (!targetMessage) {
        return interaction.reply({ content: '❌ Could not find the message.', ephemeral: true });
      }

      await interaction.reply({ content: `✅ Adding ${numTags} vote tags to [that message](${targetMessage.url})...`, ephemeral: true });

      for (let i = 0; i < numTags; i++) {
        await targetMessage.react(NUMBER_EMOJIS[i]);
      }
    } catch (err) {
      console.error(err);
      return interaction.reply({ content: '❌ Failed to add reactions. Check the message ID.', ephemeral: true });
    }
  }

  // ── /results ──
  if (interaction.commandName === 'results') {
    const messageId = interaction.options.getString('message_id');

    try {
      const message = await interaction.channel.messages.fetch(messageId);
      const poll = activePolls.get(messageId);

      const results = [];
      let totalVotes = 0;

      for (let i = 0; i < NUMBER_EMOJIS.length; i++) {
        const reaction = message.reactions.cache.get(NUMBER_EMOJIS[i]);
        if (reaction) {
          const count = reaction.count - 1; // subtract bot's own reaction
          totalVotes += count;
          const label = poll?.options[i] || `Option ${i + 1}`;
          results.push({ emoji: NUMBER_EMOJIS[i], label, count });
        }
      }

      if (results.length === 0) {
        return interaction.reply({ content: '❌ No vote reactions found on that message.', ephemeral: true });
      }

      // Sort by votes descending
      results.sort((a, b) => b.count - a.count);
      const maxCount = results[0].count || 1;

      const description = results
        .map(r => {
          const barLength = Math.round((r.count / maxCount) * 12) || 0;
          const bar = '█'.repeat(barLength) + '░'.repeat(12 - barLength);
          return `${r.emoji}  **${r.label}**\n${bar}  ${r.count} vote${r.count !== 1 ? 's' : ''}`;
        })
        .join('\n\n');

      const embed = new EmbedBuilder()
        .setTitle(`📊  ${poll?.question || 'Poll Results'}`)
        .setDescription(description)
        .setColor(0x57F287)
        .setFooter({ text: `Total votes: ${totalVotes}` })
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
    } catch (err) {
      console.error(err);
      return interaction.reply({ content: '❌ Could not fetch results. Check the message ID.', ephemeral: true });
    }
  }
});

// ── Login ───────────────────────────────────────────────────────

client.login(process.env.DISCORD_TOKEN);

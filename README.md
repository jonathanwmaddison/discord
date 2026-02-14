# Discord Vote Bot 🗳️

A Discord bot that tags posts with [1] through [10] numbered reactions so users can vote.

## Commands

| Command | Description |
|---------|-------------|
| `/poll` | Create a rich poll embed with named options and auto-reactions |
| `/quickpoll` | Add 1-10 number reactions to any existing message |
| `/results` | Show a bar-chart summary of votes on a poll message |

## Setup

### 1. Create a Discord Bot

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Click **New Application** → name it → go to **Bot** tab
3. Click **Reset Token** and copy it
4. Enable these **Privileged Intents**: Message Content, Server Members
5. Go to **OAuth2 → URL Generator**, select `bot` + `applications.commands`
6. Select permissions: Send Messages, Add Reactions, Read Message History, Embed Links
7. Copy the invite URL and add the bot to your server

### 2. Install & Run

```bash
cd discord-vote-bot
npm install
cp .env.example .env
# Edit .env and paste your bot token
npm start
```

## Usage Examples

**Create a named poll:**
```
/poll question:"Best framework?" options:3 option1:"React" option2:"Vue" option3:"Svelte"
```

**Quick-tag any message with 5 vote options:**
```
/quickpoll tags:5
```

**Check results:**
```
/results message_id:123456789012345678
```
(Right-click a message → Copy Message ID to get the ID)

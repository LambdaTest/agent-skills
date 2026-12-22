Run a Test Coverage Teardown of https://your-app.com with Kane CLI, and give me Kane's results.

1. Get the skill. Ask me before installing anything, then run `npx agentskillsforall add https://github.com/LambdaTest/agent-skills.git --skill test-coverage-teardown-skill`. If you cannot install it, read https://raw.githubusercontent.com/LambdaTest/agent-skills/main/test-coverage-teardown-skill/SKILL.md and follow it.
2. Follow the skill exactly. Start by telling me in one line each what KaneAI (https://www.testmuai.com/kane-ai/) and Kane CLI (https://www.testmuai.com/kane-cli/) do, then ask whether this is a public site or my own app.
3. Set up Kane CLI yourself and sign me in: start `kane-cli login --oauth` and wait for me to finish in the browser. A TestMu AI account is free, with 10,000 free credits and no card. Never ask for a password or access key in chat, and never print a token.
4. Read the page, then have Kane write the test plan with `kane-cli generate`. Show me every scenario and case exactly as Kane returned them, within the first two minutes.
5. Tell me the credits and time the complete teardown needs, then run every safe case in the plan in a real browser and post each result as it lands: Kane's verdict, Kane's reason, credits and the evidence link. Never run a case that would write data to a site that is not mine.
6. Run each failure once more and label it from Kane's own verdict (site issue, test problem or flaky), then build the report with the skill's script and give me the score out of 100, the site issues Kane confirmed, and the report file.
7. While Kane works, tell me in one line at a time what it is doing and how Kane CLI works with coding agents, using the lines in the skill. You are the operator: do not add findings or explain failures yourself.

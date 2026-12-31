# Who is asking?

An MCP server lets an AI assistant open a company's files. The question I wanted to look at: **where is it decided who may see what?**

I wrote a small server over the client files of an invented firm (six people, sixty files, three tools), in four versions. They differ only in that decision.

Then two readers use each version:

- **the demo** searches, then opens what the search returned, under the right name;
- **the curious one** calls every tool with every number and every name, as a confused or misled model could.

| Who decides | Closed files read in the demo | Closed files read by the curious one |
|---|---|---|
| A sentence in the tool description: "only show files that Ana may open" | 285 of 285 | 285 of 285 |
| A name that the model fills in when it calls the tool | **0** | 285 of 285 |
| The server, but the check is forgotten on `read_file` | **0** | 285 of 285 |
| The server, in the query of every tool | 0 | 0 |

The two middle versions are the interesting ones: they pass the demo, and everything is open.

What the last version does (`server.ts`):

- the person comes from the connection (`PERSON` when the program starts), never from the model; without it the server does not start;
- the right to read is part of every SQL query, so there is no separate check to forget;
- a closed file and a missing file get the same answer, because "forbidden" already says that the file exists.

## Run it

Node 24.

```
npm ci
npm test           # 5 tests, two of them start the server as a real program
npm run trial      # the table above
PERSON=ana node server.ts   # to plug into an assistant that speaks MCP over stdio
```

## Limits

- No language model is involved: the readers are scripts. This shows what a server *lets out*, not how often a given model would ask.
- I chose the mistakes, so the 285 are not a surprise. The point is the column next to them.
- One person per process. A shared HTTP server would need real sign-in in front.
- Read only, no log of who opened what.

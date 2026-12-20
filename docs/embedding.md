# Put UniView in a web page or app

| Way | How |
|---|---|
| Link to a file | `<iframe src="app/index.html?src=https://your.site/part.step"></iframe>`. Separate several files with commas. The file's host must allow cross-origin reads. |
| Files beside the viewer | Put them in `app/files/` and list them in `app/files/manifest.json`: `{"files":["part.step","drawing.pdf"],"open":0}`. `open` is the file shown first. |
| Script in the same page | `UniView.load(name, arrayBuffer)`, `UniView.openUrl(url)`, `UniView.view('front')`, `UniView.style('edges')`, `UniView.fit()`, `UniView.measure(true)` |
| Parent page talking to an iframe | `frame.contentWindow.postMessage({type:'uniview.load', name:'part.stl', data:arrayBuffer}, '*')`. The viewer sends `{type:'uniview.ready'}` when it has started. |

## Names you can pass

| Call | Accepts |
|---|---|
| `UniView.view()` | `front`, `back`, `left`, `right`, `top`, `bottom`, `iso`, `trimetric` |
| `UniView.style()` | `wire`, `hidden`, `hlr`, `shaded`, `edges` |

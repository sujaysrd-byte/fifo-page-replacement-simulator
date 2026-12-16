# FIFO Page Replacement Simulator

An interactive, animated simulation of the **First-In, First-Out (FIFO) page replacement algorithm** from operating systems. Watch each page request hit or fault, see which page leaves memory, and follow the queue that decides it.

![The simulator partway through the textbook example](docs/screenshot.png)

## Getting started

1. Download the project: select **Code**, then **Download ZIP**, and extract it. You can also clone the repository.
2. Open `index.html` in your browser.

There is nothing to install or build, and it works offline. Chrome or Edge shows the full liquid glass effect. Other browsers are designed to fall back to plain glass.

## How FIFO works

Memory holds a fixed number of pages, one per frame. For each page request:

1. **Hit:** the page is already in memory. Nothing changes, including the queue order.
2. **Fault with an empty frame:** the page loads into the first empty frame and joins the back of the queue.
3. **Fault with memory full:** the page at the front of the queue, which was loaded first, is removed. The new page takes its frame and joins the back of the queue.

FIFO looks only at when a page was loaded, not at how recently it was used.

## Features

- Step-by-step animation of every request, with a one-sentence explanation
- Memory frames and the FIFO queue shown together, coloured by page age
- Running totals for page faults, hits and fault rate
- Frame-by-frame history table, as used in textbooks
- Chart of total faults for 1 to 7 frames, which makes Belady's anomaly easy to see
- Built-in examples, or your own list of up to 40 page numbers from 0 to 99
- Responsive layout, keyboard controls and support for reduced motion

## Controls

| Action | Key |
| --- | --- |
| Play or pause | `Space` |
| Next request | `→` |
| Previous request | `←` |
| Restart | `R` |

Every action also has an on-screen button. Drag the slider to jump to any request, and use the menu beside it to change the speed.

## Try Belady's anomaly

More memory usually means fewer faults, but FIFO can break that rule. Choose the **Belady's anomaly** example and compare:

| Frames | Page faults |
| --- | --- |
| 3 | 9 |
| 4 | 10 |

## Project structure

| File | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `styles.css` | Layout, liquid glass styling and transitions |
| `fifo.js` | The FIFO algorithm and input checks, independent of the page |
| `view.js` | Draws each step and its animations |
| `app.js` | Playback, controls and state |
| `lens.js` | Draws the map for the lens refraction effect |
| `test/fifo.test.js` | Algorithm tests |

## Running the tests

The tests use the test runner built into [Node.js](https://nodejs.org/) (version 18 or later), with no packages to install.

```sh
node --test test/fifo.test.js
```

They cover the textbook example (15 faults and 5 hits with 3 frames), Belady's anomaly, queue order, frame reuse and invalid input.

## Privacy

The simulator runs entirely in your browser. It makes no network requests and does not store or collect any data.

## Credits

The lens effect is adapted from the [Liquid Glass component](https://21st.dev/@manuarora700/components/liquid-glass) on 21st.dev.

## Related project

[Next Fit Memory Allocation Simulator](https://github.com/sujaysrd-byte/next-fit-memory-allocation-simulator)

## License

Released under the [MIT License](LICENSE).

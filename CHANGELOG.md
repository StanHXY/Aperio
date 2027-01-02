# Changelog

Earlier versions are described under [Releases](https://github.com/StanHXY/revelio/releases).

## 0.9.13

**Two clicks open a figure, two more close it.** One click only selects it on the board. On words two clicks edit, as before, and on a figure's edge they undo where you dragged it.

**An open figure is all there is.** While you read one, only that one is on the screen.

- Scroll to zoom in and out where the pointer is, and drag to move it. You can't scroll past it to the next one while the words stay behind, and it never gets smaller than whole
- Dragging moves your view of it, not its place on the board. In 0.9.12 it moved the figure; a double click on a figure's edge puts such a one back
- <kbd>⇧</kbd> <kbd>1</kbd>, or a click on the percentage, shows it whole again, and a figure in space as it first stood
- On the board itself, two fingers still move and pinching zooms

**A word can be held.** Click a word that means a part of the figure, and both stay lit. The word is marked in light lilac, a little stronger while it is held. The figure goes on working meanwhile: its controls, what it says when you point at it, moving and zooming. Point at another word to look at that one for a moment; click it to hold it instead. Click the same word again, click an empty spot, or press <kbd>Esc</kbd>, to let go. With nothing held, <kbd>Esc</kbd> leads back to the board.

**Smoother.** Opening a figure, closing it and going on to the next one take the browser about half as long as before, without the long frames in between.

## 0.9.12

**Click an element to read it.** Its picture fills the window and its words stand beside it. They stay there while you move and zoom the picture, and what they name still lights up in it. Click again, or press <kbd>Esc</kbd>, and the board is as you left it.

- At the left, at the right, or below: three small buttons show when the pointer is with the words. In VS Code it is also the setting `revelio.words`
- They scroll on their own, with the wheel, the bar or the keys, and their edge can be pulled
- At their end stands the next element; a click on any other one goes there
- Controls and links work on the board as before. To step into a part of a picture, open its element first
- <kbd>⇧</kbd> and a click only selects
- In a narrow window they stand under the picture
- While you read, the board leads you away only to something new

**Names that stand beside.** A hairline leads from a name to a dot on the very thing it means, and the dot stays there when the thing moves: `S.name`, in the plane and in space. What fits into something else is drawn taken apart, along the line on which it goes together. One of the thirty-six style drawings shows it now, in place of the two gears.

**Less blue.** Lilac and orange carry a picture, what is neither is gray, and blue comes last. The skill says so more plainly, lines in a plot take their colors in that order, and the board tells the agent when blue has taken over.

A picture in space shows at once what a control has moved in it.

Update the viewer and the skill together.

## 0.9.11

- What you select has no frame around it any more: its point on the line is lit, and the other elements step back. Point at one and it comes forward
- A small button beside the zoom, there while something is selected, switches to the lit point alone. In VS Code it is also the setting `revelio.selection`

## 0.9.10

**Agents draw better pictures.** The board now shows the agent thirty-six drawings in its own style, and then the agent's finished picture among them. The README has the story: [How it learned to draw](https://github.com/StanHXY/revelio#how-it-learned-to-draw).

- Labels in a picture are white and gray as far as they can be
- Lines stand still unless the movement is the point
- A selected element has a frame and no lit background
- Wide tables and long links fit their box
- Boards open where Obsidian runs in a browser, and a finger moves the board

Update the viewer and the skill together.

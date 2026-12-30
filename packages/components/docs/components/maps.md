# Maps

## `common/map-view` — `MapView`, `openStreetMap`, types `MapGeometry`, `MapShape`, `MapLayer`, `MapMark`, `MapPattern`, `MapPictogram`, `MapKind`, `MapPlace`, `MapExtent`, `MapWindow`, `MapSketch`, `MapSketchPlace`, `MapBase`

One or a few drawings on a map: a building in its parcel, a street, a
door, a district, and in layers the many things that lie in them. Somebody can
also put a point on it, or draw a line or an area. It does not cluster. OpenLayers
(`ol`) is an **optional peer dependency**, imported the first time a map is
shown and shipped as its own chunk (see [integration.md](../integration.md)).

| Prop                            | Notes                                                                                                                                                                                                           |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`                         | required; the accessible name of the map                                                                                                                                                                        |
| `shapes`                        | `MapShape[]`: `id`, `geometry`, `label?`, `tone?` (`primary`, the default, or `context`), `color?`, `mark?`, `pattern?`, `icon?`, `look?`, `direction?`                                                         |
| `layers`                        | `MapLayer[]`, the lowest first: `id`, `label`, `shapes`, `color?`, `mark?`, `pattern?`, `icon?`, `kinds?`, `solid?`, `overview?`, `labelsAbove?`, `dashed?`, `still?`, `quiet?`, `hidden?`, `loading?`, `note?` |
| `onLayerHiddenChange`           | `(id, hidden)`: the reader switched a layer in the legend                                                                                                                                                       |
| `onMove`                        | `({ extent, metersPerPixel, place })` after each move, to bring only what is in sight                                                                                                                           |
| `defaultPlace`                  | `MapPlace`, such as the `place` of the last `onMove`: it opens there and not on the shapes                                                                                                                      |
| `home`                          | `MapExtent` that a map without shapes opens on and comes back to                                                                                                                                                |
| `target`                        | `MapExtent` to go to, such as a street that a search found, or the `MapPlace` where it stood before; a new one goes there again                                                                                 |
| `stays`                         | the map keeps its place when other `shapes` come, because the reader chooses them on it                                                                                                                         |
| `selected`, `onSelectedChange`  | the pressed shape of a layer or of the surroundings, when the application keeps it                                                                                                                              |
| `details`                       | `(shape) => ReactNode`: the card of the pressed shape                                                                                                                                                           |
| `sketch`                        | `MapSketch`: what somebody draws by hand now, `null` while nobody does, see [below](#drawing-by-hand)                                                                                                           |
| `onSketchChange`                | `(places) => void` after each step: a press, a drag, or a key                                                                                                                                                   |
| `onSketchEnd`, `onSketchCancel` | a second press on the last corner of a line, or on the first one of an area, and Escape                                                                                                                         |
| `card`                          | stands in the place of the card of a pressed shape, such as a `MapSketchCard`, and brings its own buttons                                                                                                       |
| `maxZoom`                       | how close the reader comes (default: that of the grounds); beyond its tiles a ground is only enlarged                                                                                                           |
| `base`                          | a [`MapBase`](#commonmap-base--mapbases-openstreetmap-googlesatellite-usemapbase-nomapbase-type-mapbase) that only this map has, in place of those of `MapBases`                                                |
| `height`                        | CSS height; without it 20rem, or what `className` says                                                                                                                                                          |
| labels                          | `zoomInLabel`, `zoomOutLabel`, `fitLabel`, `layersLabel`, `baseLabel`, `keyLabel`, `closeLabel`, `loadingLabel`, `tilesErrorText`, `errorText`                                                                  |

`MapGeometry` is GeoJSON in WGS 84 (longitude, latitude): `Point`,
`MultiPoint`, `LineString`, `MultiLineString`, `Polygon`, `MultiPolygon`.

```tsx
<MapView
  label="Binanın haritadaki yeri"
  shapes={[
    { id: "parsel", geometry: parcel, label: "Parsel 7", tone: "context" },
    { id: "bina", geometry: building, label: "A Blok" },
  ]}
/>;
```

Behaviour:

- It opens on the primary shapes (on all when none is primary); a single point
  at zoom 18. Without shapes it shows Turkey.
- A shape has one label, however many parts it has: in its largest area, or
  halfway along its longest line. That of a context area that surrounds a primary
  shape stands at its north edge, or at the top of the map when that edge is out
  of sight. Labels that would cover another one wait until
  somebody zooms in; a primary one comes first.
- A layer lies over the areas of `shapes`, and under their lines, points and
  labels. The primary lines lie over the lines and areas of every layer, so the
  way through a network stands out from its pipes, and under the points of the
  layers, at which lines end, and the labels of the lines that they cover. More
  than forty of them are a network of their own, whose lines get thinner from far
  away.
- A layer holds thousands of shapes: a label is written only where its shape
  has room for it, the name of a line runs along it, and points become dots far
  out. Give a layer the same array while nothing in it changes; another array
  draws that layer again and leaves the map where it is.
- Without `shapes` the map opens on what the layers bring first.
- The ground keeps its own colours, and nothing covers it: everything is drawn
  with thin lines, in the primary colour unless `color` names another one, and
  only the areas of a `solid` layer, such as buildings, have a light fill. Those of
  an `overview` layer, such as the parks of a town from far away, have one and a
  wider outline, until the application shows what lies in them. From then on
  `labelsAbove` keeps their names readable: above each area and over every other
  layer, not in the middle, where the lawns and the trees would cover them. A
  point has its label above it as plain words. Leave out the `label` of a shape
  that the title beside the map names.
- `color` is a name of [`lib/tag-color`](feedback.md), the same in light and
  dark. `mark` tells two kinds of points in one colour apart: a `ring` for
  where lines end, a `bowtie` for a valve, whose sign it is on technical
  drawings, a `gauge` where something is measured, and a `square`, `diamond` or
  `triangle`. All but the `dot` and the `ring` stay as large from far away, so
  they are for what is rare. A `number` is for a few points of `shapes` that a
  list beside the map names in an order: a disc with the `label` in it, the
  first of them on top. It is filled only in the primary colour: in one of
  `color` it is light with dark digits, which anybody can read. A shape without
  them has those of its layer, also in `onSelectedChange` and `details`. A shape
  that the application chooses itself in `selected` names its own.
- `pattern` fills an area with what it is, on a light ground, so that the kinds of
  one layer stay apart without a colour for each: `grass`, `meadow`, `shrubs`,
  `flowers`, `gravel`, `bricks`, `slabs`, `planks`, `steps`, `chevrons`, `waves`,
  `hatch`. From far away only its colour is left. Let the colour name the group and
  the pattern the kind. Both, `pattern` and `icon`, are drawn in `layers`; one of
  `shapes` is plain, because it is what the map is about.
- `icon` is a pictogram, such as one of lucide-react or of
  [`common/place-icons`](#commonplace-icons--swingicon-slideicon-seesawicon-climbingneticon-footballicon-basketballicon-tennisicon-skateboardicon-benchicon-picnictableicon-gazeboicon-floodlighticon-groundlighticon):
  in the middle of an area that has room for it, over its label, and in the disc of a
  point from close by, in the place of its `mark`. A point with one says its name
  only from very close.
- `kinds` of a layer, a `MapKind[]` with a `label` and the look of each, is its part
  of the key of the map, which a button opens over the others, "Lejant", while a
  layer that is shown has some. Name the kinds that the map really shows. A kind of
  area that has an `icon` needs `mark: "area"`, from itself or its layer, or its sign
  is the disc of a point.
- A `dashed` layer divides the ground, such as neighborhoods: dashes on a light
  ribbon, which two neighbours share without a double line. It is the first of the
  `layers`, under all others, and its names go from close by.
- A line of a layer in a colour of its own, such as a pipe, is 3 pixels wide and in
  its full colour, and a little thinner from farther away. One without `color`, such
  as a street around the thing itself, stays thinner and paler.
- `look` is `bold` for the answer to a question among many other lines: a wide
  line with a light rim, and in a layer a point as large as one of `shapes` or an
  area with a wide edge and a fill. In a `dashed` layer such an area has full lines.
  `broken` is for what is no longer in use. While the map shows an answer, give
  the other layers `quiet`: their lines get thinner and lose their labels and
  arrows, and their points say their names only from very close by. Nothing stands
  out by being paler, so there is no look for what is not certain: say that with a
  hollow arrow, another `mark`, or words.
- `direction` puts arrows on a line that runs one way, such as the water in a
  sewer: filled where the way is `known`, hollow where it is `assumed`. In `shapes`
  they follow the longest ways that the lines of one shape make together, so give
  the pipes of an answer as one `MultiLineString` for each `direction`. From far
  away only the long ways have some. They glide for five seconds after new shapes
  came, never for readers who want less motion. In a layer each line has one near
  its end, clear of the label of a point there, once it has room for it. Explain
  the hollow ones beside the map, with `MapSign`.
- Only the colour tells the lines of two layers apart, so do not rely on it
  alone: give the lines labels, and let the card of a pressed one say what it is.
- The names of the layers stand in one row at the top, each a switch with its
  mark. As many as fit stand there whole; the menu at the end of the row has all of
  them.
- A chosen shape does not hide under its own card: the map moves just so far that
  the shape stands above or beside it, until the reader moves the map or it goes
  to another `target`. It does the same for the last place of a `sketch`, such as
  when its card gets a question and grows.
- The button that closes the card floats beside the heading, and what follows has
  the whole width of the card. Start `details` with text, not with a grid or a
  flex row, which would keep clear of the button to its end.
- The shape under the pointer and the pressed one get a thicker line, and an area
  of a `solid` layer a darker fill. A press takes the nearest point, then the
  nearest line, one of a layer before one of the surroundings, so a found street
  does not cover the pipes in it, and then the area: that of the highest layer in
  which the place lies, and of several in one layer the smallest. The edge of a large
  area beside the place takes no press from it, and only what is too small to hit,
  such as a kiosk, takes one beside itself. Of two points or lines of a
  layer in one place it takes the first, whose label the map shows. The primary
  shapes, except those with a `number`, and those of a `still` layer cannot be
  pressed. A canvas has no keyboard way to a shape: offer the same records in a
  list beside the map.
- Other content in `shapes` draws and focuses again; equal content in a new
  array, or no shapes any more, leaves the map where it is. A new size keeps the
  shapes in view until the reader has moved the map.
- With `stays` other shapes leave it there too, for what the reader changes on the
  map, such as the points of a boundary that they press one by one. Take the map
  elsewhere with `target` then.
- `selected` is drawn also while no layer holds it, so a search or an address can
  choose a shape before its layer has come. A line of a layer that lies under one
  of `shapes`, such as a pipe under the way of its water, stands out from it.
- A map in a box without a size, such as in a tab that is not open yet, goes to
  its `target` as soon as it has one.
- The button with the layers, "Altlık", offers the grounds of `MapBases` and none.
  Another ground, or none, leaves the map in its place.
- Wheel, drag, pinch and double click move it; with the focus on it, arrows move
  and + and - zoom. No rotation. The keys work after a press too, which draws no
  focus ring around the map; the first key does. A finger on the map moves the
  map, not the page: leave room beside it on a phone.
- The tiles are loaded so that they can be read again where their server allows it
  (CORS), and are then on a picture of the page (`takePagePicture`). A server that
  does not allow it is asked a second time, and shows them all the same.
- In dark mode the tiles of `openStreetMap` are inverted; another ground is only
  dimmed, so aerial pictures stay true. On those thin lines have a white rim.
- Tiles that fail leave the shapes and say so in one line.
- The canvas has `data-drawn` once the shapes and their ground are on it, which a
  test waits for before it takes a picture. It says where the map stands,
  `32.854,39.921,17.5`: the longitude and the latitude of the middle, and the zoom.
  With them a test finds the place that it presses.

A page that the map fills, here in a page of an `AppShell`: the map takes the
height that the page has left, without a frame of its own, and the search in
`filters` keeps its room above it. With `fills` the floating button of a phone
stands over the map, and the buttons of the map and the card of a chosen shape
stand above it. With a `MapPanel` under the map the button stands over the panel,
whose last row scrolls out from under it, and so does the card of a chosen shape,
which leaves the map in sight. The panel stands directly after the map for this,
with nothing between or around them. Hide the actions of a phone
(`useIsMobile()`) while a card, a sketch, or a panel needs that room.

```tsx
<PageWrapper
  title="Şebeke haritası"
  filters={
    <FilterBar facets={[]} values={{}} onValuesChange={noop} label="Haritada arama">
      {search}
    </FilterBar>
  }
  actions={
    <PageActionMenu icon={PlusIcon} label="Ekle" variant="default" hidden={isPhone && isBusy}>
      <PageAction icon={SplineIcon} label="Hat" onClick={() => draw("pipe")} />
      <PageAction icon={CircleDotIcon} label="Baca" onClick={() => draw("manhole")} />
    </PageActionMenu>
  }
  fills
  bodyClassName="flex flex-col md:flex-row"
>
  <MapView
    label="Şebekelerin haritası"
    className="h-auto min-h-0 flex-1 rounded-none border-0"
    layers={[{ id: "hat", label: "Atık su hatları", shapes: pipes, color: "amber", mark: "line" }]}
    shapes={answer}
    defaultPlace={place}
    onMove={(window) => remember(window.place)}
    selected={selected}
    onSelectedChange={setSelected}
    details={(shape) => <PartCard id={shape.id} />}
  />
  {question ? (
    <MapPanel
      label="Kapatılacak vanalar"
      icon={SplineIcon}
      title="Hat Ø150 PE"
      description="İçme suyu şebekesi"
      onClose={() => ask(null)}
    >
      <MapPanelSection title="Kapatılacak vanalar" count={valves.length} trailing="Uzaklık">
        <RecordList flush dense>
          {valves.map((valve, at) => (
            <RecordRow
              key={valve.id}
              leading={<MapSign mark="number" label={`${at + 1}`} />}
              title={valve.name}
              trailing={valve.distance}
              selected={selected?.id === valve.id}
              onSelect={() => choose(valve)}
            />
          ))}
        </RecordList>
      </MapPanelSection>
    </MapPanel>
  ) : null}
</PageWrapper>;
```

### Drawing by hand

With a `sketch` a press puts a point on the map, or the next corner of a line or an
area, and chooses no shape. The application keeps the places like the value of a
field, and begins with none.

| `MapSketch`     | Notes                                                                                                    |
| --------------- | -------------------------------------------------------------------------------------------------------- |
| `kind`          | `point`: one place, which the next press takes elsewhere; `line` and `area`: a corner for each press     |
| `places`        | `MapSketchPlace[]`: `at` (longitude, latitude) and `on`, the shape onto which it went                    |
| `whole`         | the line has both of its ends, such as one that only takes another course: a press never goes on with it |
| `picks`         | the corners are points that the map shows already: only what `joins` accepts becomes one, see below      |
| `joins`         | `(shape) => boolean`: whether a place near this shape goes exactly onto it; without it none attracts     |
| `from`          | where a point stood that comes to another place now                                                      |
| `direction`     | as in `shapes`: an arrow on each stretch of the line says which way it runs, from its first place on     |
| `color`, `mark` | as in `shapes`                                                                                           |

```tsx
const [places, setPlaces] = useState<readonly MapSketchPlace[]>([]);
const sketch = useMemo(() => ({ kind: "point", places, joins, mark: "bowtie" }) as const, [places, joins]);

<MapView
  label="Şebekelerin haritası"
  layers={layers}
  maxZoom={22}
  sketch={sketch}
  onSketchChange={setPlaces}
  onSketchCancel={stop}
  card={
    <MapSketchCard
      title="Vana ekle"
      status={places[0]?.on ? `${places[0].on.label} hattının üzerinde.` : "Vananın yerine basın."}
      onCancel={stop}
      action={
        <Button size="sm" disabled={places.length === 0} onClick={next}>
          İleri
        </Button>
      }
    />
  }
/>;
```

- Within ten pixels, twenty of a finger, a place goes onto the nearest point
  that `joins` accepts, else onto the nearest end of a line, else onto the
  nearest line, which lights up. `on` names it, so only the application says
  whether anything can stand there. Hidden and `still` layers attract nothing.
- A place can be dragged, and the map stays. `onSketchChange` comes once, at the
  end. A point with `from` can be taken from there too: the lines that `joins`
  accepts and that end at `from` follow it in dashes.
- What somebody draws lies over the lines and areas of the map, and under its labels
  and the points of the layers that come after those, which all stay readable. Only
  its corners and its length lie over them.
- The length of a line stands at its end, and at a point with `from` how far it
  went. A second press on the last corner is `onSketchEnd`; the button of the
  card does the same for those who do not know it.
- An `area` closes itself: `places` never repeats the first corner at the end. Its
  size stands in its middle, a press on its first corner is `onSketchEnd` too, and
  its corners also go onto the corners and the edges of the areas that `joins`
  accepts, so that two of them lie side by side without a gap. `crossesItself` of
  `lib/map-sketch` says whether its edges cross, which the application tells in
  `problem` of the card. `picks`, `from` and `direction` say nothing beside it.
- A `whole` area takes another shape as a `whole` line does, all around, and a press
  takes a corner away as long as three are left.
- A `whole` line begins with its corners in `places`. Each can be dragged, a pull
  at the line between two of them makes another one, and a press on one between
  the ends takes it away. Leave the shape itself out of `joins`, or its old course
  holds the corners back.
- With `picks` somebody draws a line through points that the map shows already, such
  as those of a survey in a layer of their own. A press takes a point in, where
  the line passes it or else at the end, and a second press takes it out again.
  Pulling the line, or one of its corners, onto a point takes that one in there.
  On a line that `joins` accepts lies only an end of it, and between its ends it
  passes over that one. Anywhere else a press or a pull does nothing, and no press
  ends the line, so only the button of the card does. `whole` says nothing beside
  it: a line that is there already changes in the same way.
- For `onUndo` of the card, keep the `places` of every step: the last one may have
  put a corner, dragged it, or taken it away.
- With the focus on the map, the arrows move it under the next place in its
  middle, Enter puts that place, a second Enter ends a line, Backspace takes the
  last place back, and Escape is `onSketchCancel`. Enter also stops a map that still
  moves, so the place stands where the middle was. In a `whole` line Enter takes
  hold of the corner or the line in the middle and lets it go again, and Backspace
  takes away the corner that is held, or else the one in the middle. With `picks`
  Enter takes the point in the middle in, or out again.
- Escape during a drag only takes that drag back, and a window around the map
  stays open while somebody draws. Two fingers zoom the map and take no place
  along.
- The coordinates are as exact as those of the shapes that attract: give a layer
  seven digits of a degree (a centimetre) when somebody draws on it.

Rules: keep the attribution of the ground; the public tile server of
OpenStreetMap is for [modest use](https://operations.osmfoundation.org/policies/tiles/),
and it needs the `Referer` (no `no-referrer` for it in a Content Security or
Referrer Policy). A Content Security Policy also needs the tile host in
`img-src`.

## `common/map-base` — `MapBases`, `openStreetMap`, `googleSatellite`, `useMapBase`, `noMapBase`, type `MapBase`

The grounds that all maps of an application offer behind the button "Altlık", the
usual one first. Without it they offer the street map and none. The browser
remembers the choice (`kentos-map-base`), which holds for every map.

```tsx
<MapBases value={[openStreetMap, googleSatellite]}>
  <App />
</MapBases>;
```

A `MapBase` has a `url` with `{z}/{x}/{y}`, its `attribution`, and optionally
`maxZoom` (19), `picture` for pictures from above, on which thin lines get a white
rim, `label` ("Harita") and `icon`. `useMapBase(own?)` gives the
`bases`, the chosen `base` or `null`, and `setBase(url)`, which takes `noMapBase`
for none, to show the choice elsewhere. A ground of its own (`base` of a
`MapView`) is taken away on that map alone.

Rules: `googleSatellite` needs no key, but Google does not document its address
and promises nothing for it, and its
[terms](https://developers.google.com/maps/documentation/tile/policies) do not
allow anybody to trace its pictures: decide whether the application offers it. Its
host is `mt1.google.com` for a Content Security Policy.

## `common/map-sketch-card` — `MapSketchCard`

The `card` of a `MapView` with a `sketch`: what somebody draws, what the next
press does, and the way on and out. Its text has the room of two lines, so the
buttons stay where they are while it changes, and a screen reader hears it.

| Prop                       | Notes                                                                               |
| -------------------------- | ----------------------------------------------------------------------------------- |
| `title`                    | required; what somebody draws: "Vana ekle"                                          |
| `status`                   | required; what the next press does, then what the places mean: "Ø200 PE hattında"   |
| `problem`                  | why it cannot stay so, in the place of `status` with a warning sign                 |
| `onCancel`                 | required; "Vazgeç"                                                                  |
| `onUndo`, `undoDisabled`   | "Geri al" for a line, which takes its last corner back                              |
| `action`                   | the button that goes on, `disabled` until the sketch is complete                    |
| `children`                 | a field that has to be known before the next step, between the text and the buttons |
| `cancelLabel`, `undoLabel` | other words for the buttons                                                         |

Rules: ask in the card only what the map needs to go on; the fields of a record
belong in a window after it.

## `common/map-panel` — `MapPanel`, `MapPanelSection`

What a page says beside the `MapView` that fills it, such as the numbers of the
answer that the map draws. It looks like the page of a record that became narrow:
at the top what it is about, and below it cards on the ground of the page. It is
22.5rem wide (25rem on a wide screen) at the right of the map and as high, and
under it on a phone, at most 45 % of the screen high. Its body scrolls, and
leaves the map its size. Its cards end `--gutter` before the edge, where the rest
of the page ends, also beside a scroll bar. It stands after the map in a body that is
`flex flex-col md:flex-row`, as in the example above. For what one pressed shape
is, use `details` of the map.

| Prop          | Notes                                                                                  |
| ------------- | -------------------------------------------------------------------------------------- |
| `label`       | required; what the panel is for, for screen readers: "Kapatılacak vanalar"             |
| `icon`        | the kind of the thing, in a tile before its name, as at the top of its page            |
| `title`       | required; the thing that it is about now, in one line: text, or the way to its record  |
| `description` | a quiet line under the title                                                           |
| `loading`     | the name is on its way: its place stands, and only screen readers hear the `title`     |
| `controls`    | what changes the whole content, such as a `Segmented`; it stays while the body scrolls |
| `onClose`     | required; the button at the right of the title                                         |
| `closeLabel`  | "Kapat"                                                                                |

`MapPanelSection` is one part of the body as a card: `title` in one line, `count`
after it, `chip` such as a `LegalChip` with `inline`, of which only the icon has room
here, `trailing` with a word for
the numbers at the ends of the rows ("Uzaklık"), and from edge to edge what stands
below, mostly a `RecordList` with `flush` and `dense`.

Rules: everything in the body stands in a `MapPanelSection` or is an `Alert` or a
state such as `ErrorState`, never loose text; a number stands in `trailing` of
its row; an `Alert` above the cards says what somebody has to know first.

## `common/map-sign` — `MapSign`

The sign of a layer or a shape as the map draws it, for the words beside the map
that speak of it. The legend of `MapView` uses it. It is hidden from screen
readers, so the words name what it shows: "kırmızı üçgenler", "içi boş oklar".

| Prop              | Notes                                                                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `mark`            | a `MapMark`: `dot` (default), `line`, `area` (default with a `pattern`), `ring`, `square`, `diamond`, `triangle`, `bowtie`, `gauge`, `number` |
| `label`           | what stands in the disc of a `number`, as the `label` of its shape                                                                            |
| `color`           | a name of [`lib/tag-color`](feedback.md); without it the primary colour, as in `shapes`                                                       |
| `look`            | `broken`, as on the map                                                                                                                       |
| `direction`       | a `line` with the arrow that it has on the map: `known` or `assumed`                                                                          |
| `bearing`         | which way that arrow points, in degrees from the north, as `bearingBetween` of `lib/map-sketch` says                                          |
| `pattern`, `icon` | as in `shapes`: the fill of an `area`, and its pictogram or that in the disc of a point                                                       |
| `dashed`          | an `area` with an outline of dashes, as in a `dashed` layer                                                                                   |
| `wide`            | an `area` as a field in which its pattern is easy to recognise, as in a key                                                                   |
| `muted`           | quiet and hollow, such as for a layer that is off                                                                                             |

```tsx
<RecordRow leading={<MapSign mark="number" label="1" />} title="Vana Ø150" trailing="12 m" />;
```

## `common/map-key` — `MapKey`, `namedLayers`

The key of a map: the `kinds` of its shown layers under the names of these, each with
its sign. A `MapView` opens it with its button "Lejant"; it can also stand beside a
map or on a printed page. A layer whose only kind has its own name, such as "Su",
stands there without a heading. `namedLayers` says which layers it would list.

```tsx
<MapKey layers={layers} />;
```

## `common/place-icons` — `SwingIcon`, `SlideIcon`, `SeesawIcon`, `ClimbingNetIcon`, `FootballIcon`, `BasketballIcon`, `TennisIcon`, `SkateboardIcon`, `BenchIcon`, `PicnicTableIcon`, `GazeboIcon`, `FloodlightIcon`, `GroundLightIcon`

Pictograms of outdoor places that lucide-react does not have, on its grid and with
its lines, for a map, a menu, or a button. Look in lucide-react first: it has a
dumbbell, a volleyball, a cup, a camera, and trees.

```tsx
<MapSign icon={BenchIcon} color="purple" />;
```

## `common/coordinate-menu` — `CoordinateMenu`

"Koordinatları indir": a button whose menu saves the corners of a drawing as a
file, made in the browser. `load(system)` brings the drawing when a file is
chosen, in metres (`projected`) or in WGS 84 (`geographic`), as the format needs.

| Prop         | Notes                                                                                  |
| ------------ | -------------------------------------------------------------------------------------- |
| `name`       | required; names the file and the drawing in it: "Parsel 101/7" → `parsel-101-7.ncn`    |
| `load`       | required; `Promise<MapGeometry \| null>`; the message of a plain `Error` is shown      |
| `projection` | required; the plane of the metres, "TUREF / TM36"                                      |
| `iconOnly`   | only the icon, such as in `actions` of `WindowDialogHeader`; the rest are button props |

```tsx
<CoordinateMenu name="Parsel 101/7" projection="TUREF / TM36" load={(system) => readGeometry(id, system)} />;
```

Rules: `load` must bring metres with their millimetres from where they are kept;
never compute them from rounded degrees.

## `common/coordinate-import` — `CoordinateImport`, `drawingOf`, types `CoordinateImportValue`, `CoordinateShape`

A file field that reads coordinates, lists the points, and lets the reader say
whether they draw points, a line or an area. It saves nothing.

| Prop            | Notes                                                                           |
| --------------- | ------------------------------------------------------------------------------- |
| `types`         | what the drawing may be, the likeliest first (`Point`, `LineString`, `Polygon`) |
| `onValueChange` | `{ fileName, content, geometry }` after each choice, `null` while there is none |

```tsx
<CoordinateImport types={["Polygon"]} onValueChange={(value) => setGeometry(value?.geometry ?? null)} />;
```

Rules: check `content.system` before you save: metres of another zone look like
those of yours. It converts nothing.

## `lib/coordinate-file` — `coordinateFile`, `coordinateText`, `coordinatePoints`, `coordinateFileName`, `coordinateFormats`, types `CoordinateFormat`, `CoordinateFormatInfo`, `CoordinatePoint`, `CoordinateSystem`

The files themselves. A point has a `name`, `x` (east, "Y" on Turkish maps), `y`
(north, "X"), and perhaps `z` and a `code`. The corners are numbered from 1
through all parts, and **a ring is always closed**: its first point comes again
as the last one, with the next number, because a controller refuses two points
of one name.

| Format           | System | A line                                     |
| ---------------- | ------ | ------------------------------------------ |
| `txt`            | metres | point, Y, X with tabs, under a heading     |
| `ncn`            | metres | point, Y, X, Z in columns                  |
| `csv-yx`         | metres | `point,Y,X,Z,code`                         |
| `csv-xy`         | metres | `point,X,Y,Z,code`                         |
| `gsi`            | metres | GSI-16 words 11, 81, 82, 83 in millimetres |
| `sdr`            | metres | SDR33 records `08KI`, the north first      |
| `kml`, `kmz`     | WGS 84 | the drawing, and its points in a folder    |
| `geojson-points` | WGS 84 | a feature for each point                   |
| `geojson`        | WGS 84 | the drawing as one feature                 |

A point without a height gets 0.000 where a format has a place for it.

## `lib/coordinate-read` — `readCoordinates`, `shapeOfPoints`, `coordinateFileTypes`, `coordinateLimits`, types `CoordinateContent`, `CoordinateOrder`, `CoordinateSource`

`readCoordinates(file, { order? })` reads the same files back, and those of other
programs, by what they hold and not by their ending: tables with tabs,
semicolons, commas or spaces and either decimal sign, GSI-8 and GSI-16, SDR33,
KML, KMZ, GeoJSON. It resolves to the points, the drawings, the system, and the
lines that it could not read, and fails with a Turkish message. A line of a
table begins with the name of its point; without one, as in "Y X Z", the points
are numbered. The size of the numbers tells the two apart, or their decimals.

East and north are told apart by their size, for metres to the north have seven
digits; `order` is `unsure` when the numbers do not say it, and then counts what
the caller asked for. `shapeOfPoints(points, "Polygon")` draws a closed area. A
ring ends where it returns to its first point, and the next point begins another:
a hole, or a part of its own. The parts of a line are not marked in a file of
points, so they come back as one line.

## `lib/map-shapes` — `geometryPositions`, `geometryExtent`, `focusExtent`, `sameShapes`, `surrounds`, `holds`, `widened`, `wayFromUnder`, `northEdge`, `placeAbove`, `scaleBar`, types `MapPosition`, `MapExtent`, `MapBox`, `MapGeometry`, `MapShape`, `MapLayer`, `MapMark`, `MapKind`, `MapPlace`, `MapWindow`

The types of the shapes and the plain arithmetic around them, without a map
library: the box around geometries (`[west, south, east, north]`), what a map
opens on, equality by content, whether an area surrounds another shape and where
its label then stands (`northEdge`), where a name stands above an area
(`placeAbove`), whether a box lies in another (`holds`), a box with room around
it (`widened`), how far a map moves so that a shape does not lie under a card
(`wayFromUnder`), and the round distance of the scale bar.

```ts
geometryExtent([{ type: "Point", coordinates: [32.85, 39.92] }]); // [32.85, 39.92, 32.85, 39.92]
```

## `lib/map-sketch` — `metersBetween`, `bearingBetween`, `metersAlong`, `metersText`, `squareMetersOf`, `squareMetersText`, `crossesItself`, `nearestOnLine`, `attracted`, `cornersNextTo`, `withPlace`, `withMovedPlace`, `withCorner`, `withoutPlace`, `cornerBeside`, `isOnePoint`, `withoutTwins`, types `MapSketch`, `MapSketchPlace`, `NearestOnLine`

What somebody draws by hand, and its arithmetic on the ground, without a map
library: the metres between two places or along a line, exact to millimetres
within a town, a length as a map writes it (`metersText`), and where a line
passes a place (`nearestOnLine`). For the corners of an area, how large it is
(`squareMetersOf`, written by `squareMetersText`) and whether its edges cross
(`crossesItself`). The others are what `MapView` does at a press.

```ts
const passed = nearestOnLine(pipe.coordinates, place.at); // { at, distance, along, length, next }, in metres
metersText(passed.along); // "68,2 m"
```

## `lib/map-flow` — `flowRuns`, `flowArrows`, `flowArrowAt`, `flowArrowAtEnd`, `flowShift`, `flowTime`, `arrowImage`, types `FlowRun`, `FlowArrow`, `FlowLook`

The arrows of a `direction`, for a canvas of any kind and without a map library:
lines joined into the longest ways that they make (`flowRuns`), where arrows stand
on one of them in a part of the ground (`flowArrows`), how far they have glided
(`flowShift`), and their picture (`arrowImage`). An application uses `direction`
of `MapView`, not this.

## `lib/map-looks` — `mapPatterns`, `patternFill`, `iconLines`, `iconName`, `iconImage`, types `MapPattern`, `MapPatternTile`, `MapPictogram`, `IconLook`

The patterns and the pictograms of a map, which `lib/map` draws on its canvas and
`MapSign` beside the map, from the same lines. A new pattern is one more tile in
`mapPatterns`. An application uses the types of `MapView`, not this.

## `lib/map` — `openMap`, `readMapPaint`, types `MapPaint`, `MapTiles`, `MapSurface`

The one file that imports `ol`; `MapView` loads it on first use. An application
uses `MapView`, not this. Its types say nothing about the library.

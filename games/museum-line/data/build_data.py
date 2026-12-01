import json
from collections import deque

S = {
 "gc":"Grand Central 42 St",
 "lex103":"103 St (Lexington Av)","lex96":"96 St (Lexington Av)","lex86":"86 St (Lexington Av)",
 "lex77":"77 St","lex68":"68 St Hunter College","lex59":"59 St (Lexington Av)",
 "lex51":"51 St (Lexington Av 53 St)","park33":"33 St","park23":"23 St (Park Av)",
 "usq":"14 St Union Sq","bleecker":"Bleecker St (Broadway Lafayette St)",
 "canal_e":"Canal St (Lafayette St)","bbch":"Brooklyn Bridge City Hall","fulton":"Fulton St",
 "bowling":"Bowling Green","boro":"Borough Hall","atlantic":"Atlantic Av Barclays Center",
 "gap":"Grand Army Plaza","epkwy":"Eastern Parkway Brooklyn Museum","tsq":"Times Sq 42 St",
 "hy":"34 St Hudson Yards","bryant":"5 Av Bryant Park","vernon":"Vernon Blvd Jackson Av",
 "courtsq":"Court Sq","qbp":"Queensboro Plaza","woodside":"61 St Woodside",
 "jackson":"74 St Broadway (Jackson Heights)","junction":"Junction Blvd",
 "corona":"103 St Corona Plaza","s111":"111 St","willets":"Mets Willets Point",
 "a190":"190 St","a168":"168 St","a145":"145 St","a125":"125 St","a110":"Cathedral Pkwy 110 St",
 "a96":"96 St (Central Park West)","a81":"81 St Museum of Natural History",
 "a72":"72 St (Central Park West)","cc":"59 St Columbus Circle","penn":"34 St Penn Station",
 "e23":"23 St (8 Av)","e14":"14 St (8 Av)","w4":"West 4 St Washington Sq",
 "canal_w":"Canal St (6 Av)","fifth53":"5 Av 53 St","sev53":"7 Av 53 St",
 "rock":"47 to 50 Sts Rockefeller Center","herald":"34 St Herald Sq","six14":"14 St (6 Av)",
 "delancey":"Delancey St Essex St","lex125":"125 St (Lexington Av)","gc149":"149 St Grand Concourse",
 "yankee":"161 St Yankee Stadium","stgeorge":"St George Ferry Terminal","snug":"Snug Harbor","a36":"36 Av (Astoria)","fifth59":"5 Av 59 St","sev57":"57 St 7 Av",
}
L = [
 ("green","Lexington Avenue","4, 5, 6","#00933C",["yankee","gc149","lex125","lex103","lex96","lex86","lex77","lex68","lex59","lex51","gc","park33","park23","usq","bleecker","canal_e","bbch","fulton","bowling","boro"]),
 ("red","Brooklyn","2, 3","#EE352E",["boro","atlantic","gap","epkwy"]),
 ("shuttle","42 Street Shuttle","S","#808183",["gc","tsq"]),
 ("purple","Flushing","7","#B933AD",["hy","tsq","bryant","gc","vernon","courtsq","qbp","woodside","jackson","junction","corona","s111","willets"]),
 ("blue","Eighth Avenue and Central Park West","A, B, C","#0039A6",["a190","a168","a145","a125","a110","a96","a81","a72","cc","tsq","penn","e23","e14","w4","canal_w","fulton"]),
 ("crosstown","53 Street","E, M","#0039A6",["courtsq","lex51","fifth53","sev53","tsq"]),
 ("orange","Sixth Avenue","B, D, F, M","#FF6319",["cc","sev53","rock","bryant","herald","six14","w4","bleecker","delancey"]),
 ("concourse","Concourse","B, D","#FF6319",["a145","yankee"]),
 ("ferry","Staten Island Ferry and S40 bus","Ferry, bus","#F2A900",["bowling","stgeorge","snug"]),
 ("grey","14 Street","L","#A7A9AC",["e14","six14","usq"]),
 ("yellow","Broadway and Astoria","N, Q, R, W","#FCCC0A",["a36","qbp","lex59","fifth59","sev57","tsq","herald","usq"]),
]
for *_, stops in L:
    for s in stops: assert s in S, s
adj = {k:set() for k in S}
for *_, stops in L:
    for a,b in zip(stops,stops[1:]): adj[a].add(b); adj[b].add(a)
assert all(adj[k] for k in S)

def bfs(src):
    d={src:0}; p={src:None}; q=deque([src])
    while q:
        u=q.popleft()
        for v in sorted(adj[u]):
            if v not in d: d[v]=d[u]+1; p[v]=u; q.append(v)
    return d,p
def path(p,t):
    out=[]
    while t: out.append(t); t=p[t]
    return out[::-1]

M = [
 ("FRK","The Frick Collection","Manhattan","lex68","6 uptown to 68 St Hunter College, then walk west to Fifth Avenue.",[
  ("St. Francis in the Desert","Giovanni Bellini, about 1476 to 1478. The saint steps out of his cave into a glowing Italian landscape."),
  ("Sir Thomas More","Hans Holbein the Younger, 1527. A portrait famous for its velvet sleeves and five o'clock shadow."),
  ("Mistress and Maid","Johannes Vermeer, about 1667. One of only about three dozen Vermeers in the world."),
  ("Self Portrait","Rembrandt, 1658. The artist paints himself like a king while nearly bankrupt."),
  ("The Progress of Love","Jean Honoré Fragonard, begun 1771. A room of romantic panels first painted for Madame du Barry."),
  ("Comtesse d'Haussonville",'Jean Auguste Dominique Ingres, 1845. A young countess in blue silk, with her reflection in the mirror behind her.')]),
 ("MET","The Metropolitan Museum of Art","Manhattan","lex77","6 uptown to 77 St (or 4, 5, 6 to 86 St), then walk west to Fifth Avenue.",[
  ("Washington Crossing the Delaware","Emanuel Leutze, 1851. More than 21 feet wide."),
  ("The Temple of Dendur","An Egyptian temple from about 10 BCE (Before Common Era), rebuilt stone by stone inside a glass hall."),
  ("Madame X","John Singer Sargent, 1884. The portrait caused a scandal in Paris."),
  ("Wheat Field with Cypresses","Vincent van Gogh, 1889."),
  ("William the Hippopotamus","A small blue faience hippo from ancient Egypt, about 3,900 years old; the unofficial mascot of the museum."),
  ('The Death of Socrates','Jacques Louis David, 1787. The philosopher reaches for the cup of hemlock.')]),
 ("GUG","Solomon R. Guggenheim Museum","Manhattan","lex86","4, 5 or 6 uptown to 86 St, then walk west to Fifth Avenue.",[
  ("Composition 8","Vasily Kandinsky, 1923. Circles, lines and triangles arranged like music."),
  ("Paris Through the Window","Marc Chagall, 1913."),
  ("Woman with Yellow Hair","Pablo Picasso, 1931."),
  ("Yellow Cow","Franz Marc, 1911. A leaping cow in colors no cow has ever been."),
  ("Before the Mirror","Édouard Manet, 1876."),
  ('The rotunda',"Frank Lloyd Wright, opened 1959. The spiral ramp is the museum's most famous work of art.")]),
 ("MCNY","Museum of the City of New York","Manhattan","lex103","6 uptown to 103 St, then walk west to Fifth Avenue.",[
  ("The Stettheimer Dollhouse","Built by Carrie Stettheimer from 1916 to 1935, with tiny original artworks by her artist friends."),
  ("Starlight","A hanging light sculpture of more than 5,000 points of light in the rotunda (Cooper Joseph Studio, 2013)."),
  ("How the Other Half Lives photographs","Jacob Riis's pictures of tenement life in the 1880s and 1890s."),
  ("Changing New York photographs","Berenice Abbott's record of the city in the 1930s."),
  ("Portrait of Elizabeth Schuyler Hamilton","Ralph Earl, 1787. Painted while the artist was in debtors' prison."),
  ('Timescapes',"A film that tells four centuries of the city's history across three screens.")]),
 ("MOMA","The Museum of Modern Art (MoMA)","Manhattan","fifth53","6 uptown to 51 St, change to the E or M, one stop to 5 Av 53 St.",[
  ("The Starry Night","Vincent van Gogh, 1889."),
  ("Les Demoiselles d'Avignon","Pablo Picasso, 1907. The painting that opened the door to Cubism."),
  ("The Persistence of Memory","Salvador Dalí, 1931. The melting clocks; smaller than most people expect."),
  ("Campbell's Soup Cans","Andy Warhol, 1962. Thirty two canvases, one for each flavor."),
  ("Water Lilies","Claude Monet, 1914 to 1926. A triptych that fills a whole wall."),
  ('Self Portrait with Cropped Hair','Frida Kahlo, 1940.')]),
 ("INT","Intrepid Museum","Manhattan","hy","7 to 34 St Hudson Yards, then walk north along the Hudson to Pier 86.",[
  ("Space Shuttle Enterprise","The prototype orbiter that proved a shuttle could glide home."),
  ("Concorde","The British Airways jet that crossed the Atlantic in under three hours."),
  ("Submarine Growler","A Cold War guided missile submarine you can walk through."),
  ("Blackbird spy plane","A Lockheed reconnaissance jet built to fly at three times the speed of sound."),
  ("The flight deck of Intrepid","The aircraft carrier itself, launched in 1943; it later recovered returning astronauts."),
  ('Avenger torpedo bomber','The kind of plane that flew from this deck in the Second World War.')]),
 ("NYH","The New York Historical","Manhattan","a72","Shuttle or 7 to Times Sq, then the C uptown to 72 St and a short walk north.",[
  ("The Course of Empire","Thomas Cole, 1833 to 1836. Five paintings following one landscape from wilderness to ruin."),
  ("The Birds of America watercolors","John James Audubon's original life size paintings."),
  ("The Dragonfly Lamp","Tiffany Studios, designed by Clara Driscoll; part of a gallery of 100 glowing lamps."),
  ("Le Tricorne","A stage curtain painted by Pablo Picasso in 1919, about 20 feet tall."),
  ("George Washington's inaugural armchair","The chair he used at Federal Hall in 1789."),
  ('The Lincoln and Douglass bronzes','Life size statues of Abraham Lincoln and Frederick Douglass that greet visitors at the two entrances.')]),
 ("NAT","American Museum of Natural History","Manhattan","a81","Shuttle or 7 to Times Sq, then the C uptown to 81 St.",[
  ("The Blue Whale","A 94 foot model suspended over the Hall of Ocean Life."),
  ("Tyrannosaurus rex","One of the most famous dinosaur skeletons in the world."),
  ("The Titanosaur","A 122 foot cast so long that its head pokes out of the gallery door."),
  ("The Star of India","A 563 carat star sapphire, about two billion years old."),
  ("Ahnighito","A 34 ton piece of the Cape York meteorite; the floor supports go down to bedrock."),
  ('The African elephants','A herd of eight in the middle of the Akeley Hall of African Mammals.')]),
 ("CLO","The Met Cloisters","Manhattan","a190","Shuttle or 7 to Times Sq, then the A uptown to 190 St.",[
  ("The Unicorn Rests in a Garden","The best known of the Unicorn Tapestries, woven around 1500."),
  ("The Mérode Altarpiece","Workshop of Robert Campin, about 1427 to 1432. An Annunciation set in a Flemish living room."),
  ("The Cuxa Cloister","Pink marble arcades from a twelfth century monastery in the Pyrenees."),
  ("The Fuentidueña Apse","The end of a twelfth century Spanish church, moved here block by block."),
  ("The Cloisters Cross","A walrus ivory cross carved with nearly a hundred tiny figures."),
  ("Tomb effigy of Jean d'Alluye",'A stone knight from about 1248, asleep with his sword and shield.')]),
 ("WHI","Whitney Museum of American Art","Manhattan","e14","4, 5 or 6 downtown to 14 St Union Sq, then the L to 8 Av.",[
  ("Early Sunday Morning","Edward Hopper, 1930."),
  ("Calder's Circus","Alexander Calder, 1926 to 1931. A miniature circus of wire, cork and cloth that he performed himself."),
  ("Three Flags","Jasper Johns, 1958."),
  ("Dempsey and Firpo","George Bellows, 1924. A boxer knocked clean out of the ring."),
  ("Music, Pink and Blue No. 2","Georgia O'Keeffe, 1918."),
  ('A Woman in the Sun','Edward Hopper, 1961.')]),
 ("TEN","Tenement Museum","Manhattan","delancey","6 downtown to Bleecker St, then the F downtown to Delancey St.",[
  ("Schneider's Lager Beer Saloon","A German saloon of the 1870s, recreated in the basement of 97 Orchard Street."),
  ("The Levine garment workshop","A family home that doubled as a dress factory in the 1890s."),
  ("The Rogarshevsky apartment","A Sabbath table set for a Lithuanian Jewish family in the 1910s."),
  ("The Baldizzi apartment","An Italian family's home during the Great Depression."),
  ("The Moore apartment","The home of an Irish family in 1869."),
  ('The Saez Velez apartment','The home of a Puerto Rican family in the 1960s, at 103 Orchard Street.')]),
 ("SEA","South Street Seaport Museum","Manhattan","fulton","4 or 5 downtown to Fulton St, then walk east to the river.",[
  ("Wavertree","An iron hulled sailing ship built in 1885."),
  ("Lightship Ambrose","A floating lighthouse from 1908 that guided ships into New York Harbor."),
  ("Schooner Pioneer","Built in 1885 and still sailing the harbor."),
  ("Tugboat W.O. Decker","A wooden tug from 1930."),
  ("Bowne & Co.","A working letterpress print shop under a name that dates to 1775."),
  ('Schermerhorn Row',"The museum's galleries fill a block of counting houses built from 1810 to 1812.")]),
 ("TRA","New York Transit Museum","Brooklyn","boro","4 or 5 downtown to Borough Hall.",[
  ("The Court Street station","The museum is inside a real subway station that opened in 1936."),
  ("The wooden elevated cars","Brooklyn Union cars from the first years of the 1900s."),
  ("City Car Number 100","The first car of the city owned Independent subway, from the early 1930s."),
  ("The Money Train","An armored car that collected fares from stations at night."),
  ("The turnstile collection","From wooden paddles to token slots to card readers."),
  ('The fare tokens','Every design of subway token from 1953 to 2003.')]),
 ("BKM","Brooklyn Museum","Brooklyn","epkwy","4 or 5 downtown to Borough Hall or Atlantic Av, then the 2 or 3 to Eastern Parkway Brooklyn Museum.",[
  ("The Dinner Party","Judy Chicago, 1974 to 1979. A triangular table set for 39 women from history."),
  ("Bird Lady","An Egyptian figure with raised arms, about 5,500 years old."),
  ("A Storm in the Rocky Mountains, Mt. Rosalie","Albert Bierstadt, 1866. Nearly twelve feet wide."),
  ("Napoleon Leading the Army over the Alps","Kehinde Wiley, 2005."),
  ("Brooklyn Bridge","Georgia O'Keeffe, 1949."),
  ('George Washington','Gilbert Stuart, 1796. A full length portrait of the first president.')]),
 ("PS1","MoMA PS1 (Museum of Modern Art, Public School 1)","Queens","courtsq","7 toward Queens to Court Sq.",[
  ("Meeting","James Turrell. A room with a square opening in the ceiling for watching the sky change."),
  ("Selbstlos im Lavabad","Pipilotti Rist, 1994. A tiny video hidden in a hole in the floor."),
  ("The Hole at P.S.1","Alan Saret, 1976. A cut through the brick wall that lets in a shaft of daylight."),
  ("Stair Procession","William Kentridge, 2000. Figures marching up a stairwell."),
  ("Central Governor","Saul Melman, 2010. The old school boiler covered in gold leaf."),
  ('The schoolhouse','The building itself: a red brick public school from the 1890s, turned into an art space in 1976.')]),
 ("MMI","Museum of the Moving Image","Queens","a36","7 to Queensboro Plaza, then the N or W to 36 Av.",[
  ("Kermit the Frog","One of the original puppets, in the Jim Henson Exhibition."),
  ("Big Bird","The full size costume, also in the Jim Henson Exhibition."),
  ("Tut's Fever Movie Palace","A hand painted miniature cinema by Red Grooms and Lysiane Luong."),
  ("Feral Fount","Gregory Barsamian's spinning sculpture that turns into animation under a strobe light."),
  ("The Exorcist dummy","The mechanical figure with the head that turns all the way round."),
  ('The video arcade','Classic arcade cabinets that visitors can still play.')]),
 ("ARM","Louis Armstrong House Museum","Queens","corona","7 toward Queens to 103 St Corona Plaza.",[
  ("Armstrong's trumpet","A gold plated Selmer horn."),
  ("The turquoise kitchen","Custom blue lacquer cabinets, kept just as Louis and Lucille left them."),
  ("The mirrored bathroom","Floor to ceiling mirrors and gold fixtures."),
  ("The collaged tape boxes","Hundreds of reel to reel boxes that Armstrong decorated by hand."),
  ("The den","Where he recorded himself talking, laughing and practicing."),
  ('The Japanese inspired garden',"Lucille's garden next door, with a small bar and a fish pond.")]),
 ("QNS","Queens Museum","Queens","willets","7 toward Queens to Mets Willets Point.",[
  ("The Panorama of the City of New York","A model of all five boroughs with about 895,000 buildings, made for the 1964 World's Fair."),
  ("The Tiffany lamps","From the Neustadt Collection of Tiffany Glass."),
  ("The Watershed relief map","A giant model of the city's water supply, made in the 1930s."),
  ("The World's Fair collection","Souvenirs from the 1939 and 1964 fairs held in this park."),
  ("The Unisphere","The 140 foot steel globe just outside the front door."),
  ('The New York City Building',"The museum's home, built for the 1939 World's Fair; the United Nations General Assembly met here from 1946 to 1950.")]),
 ("SMH","Studio Museum in Harlem","Manhattan","a125","Shuttle or 7 to Times Sq, then the 2 or 3 uptown to 125 St.",[
  ("Untitled (flag)","David Hammons, 2004. A red, black and green American flag that flies on the front of the building."),
  ("Give Us a Poem","Glenn Ligon, 2007. A neon sign in the lobby that flashes a two word poem improvised by Muhammad Ali."),
  ("The Joyful Mysteries","Houston E. Conwill, 1984. Seven bronze time capsules, due to be opened in September 2034."),
  ("The terrace sound sculpture","Camille Norment. Brass tubing that carries a chorus of voices up the stairs to the roof."),
  ("yes we're open and yes we're black owned","Lauren Halsey, 2021. Shown in the opening collection display, which rotates."),
  ('Art Is . . .',"Lorraine O'Grady, 1983. Photographs of Harlem paradegoers posing inside gold picture frames.")]),
 ("BXM","The Bronx Museum of the Arts","Bronx","yankee","4 uptown to 161 St Yankee Stadium, then walk north on the Grand Concourse.",[
  ("Taino Invasion from Outer Space","Martin Wong, 1993."),
  ("LEE","Henry Chalfant, 1979. One of his photographs of whole subway cars covered in graffiti."),
  ("Rush Hour, Brooklyn, New York","Jamel Shabazz, 1980. Street photography from the early days of hip hop style."),
  ("The Hip Hop Project","Nikki S. Lee, 2001. The artist photographs herself as a member of the scene."),
  ("Moon Meditations for Martin I","Abigail DeVille, 2018."),
  ('Garage, Bronx Golf Center','Valeri Larko, 2017. A painter who sets up her easel in the industrial corners of the Bronx.')]),
 ("SIM","Staten Island Museum","Staten Island","snug","4 or 5 downtown to Bowling Green, the Staten Island Ferry to St George, then the S40 bus to Snug Harbor.",[
  ("Hollick the Mastodon","A full size replica that bursts through the wall of a painted forest."),
  ("The mastodon tooth","A giant molar found on Staten Island itself."),
  ("The Staten Island Ferry","Griselda Healy, 1997. An oil painting of the boat that brought you here."),
  ("Opening the Treasure Box","Objects from five continents; the oldest is about 4,000 years old."),
  ("Building A","The museum's home, built in 1879 as part of a retirement village for sailors."),
  ('Girl with Flowers','An oil painting by Raphael Soyer.')]),
]

KIND_DEFAULT={"FRK":"painting","MET":"painting","GUG":"painting","MCNY":"photo","MOMA":"painting","INT":"aircraft","NYH":"painting","NAT":"fossil","CLO":"sculpture","WHI":"painting","TEN":"room","SEA":"ship","TRA":"train","BKM":"painting","PS1":"sculpture","MMI":"puppet","ARM":"room","QNS":"building","SMH":"sculpture","BXM":"photo","SIM":"fossil"}
KIND={"The Temple of Dendur":"building","William the Hippopotamus":"sculpture","The rotunda":"building",
"The Stettheimer Dollhouse":"object","Starlight":"light","Portrait of Elizabeth Schuyler Hamilton":"painting","Timescapes":"film",
"Space Shuttle Enterprise":"spacecraft","Submarine Growler":"ship","The flight deck of Intrepid":"ship",
"The Dragonfly Lamp":"light","Le Tricorne":"textile","George Washington's inaugural armchair":"furniture","The Lincoln and Douglass bronzes":"sculpture",
"The Blue Whale":"animal","The Star of India":"gem","Ahnighito":"gem","The African elephants":"animal",
"The Unicorn Rests in a Garden":"textile","The Mérode Altarpiece":"painting","The Cuxa Cloister":"building","The Fuentidueña Apse":"building",
"Calder's Circus":"sculpture","Bowne & Co.":"document","Schermerhorn Row":"building",
"The Court Street station":"building","The turnstile collection":"object","The fare tokens":"object",
"The Dinner Party":"object","Bird Lady":"sculpture",
"Meeting":"light","Selbstlos im Lavabad":"film","The Hole at P.S.1":"building","Central Governor":"object","The schoolhouse":"building",
"Tut's Fever Movie Palace":"building","Feral Fount":"sculpture","The video arcade":"film",
"Armstrong's trumpet":"instrument","The collaged tape boxes":"object","The Japanese inspired garden":"garden",
"The Tiffany lamps":"light","The Watershed relief map":"map","The World's Fair collection":"object","The Unisphere":"map",
"Untitled (flag)":"textile","Give Us a Poem":"light","Art Is . . .":"photo",
"Taino Invasion from Outer Space":"painting","Moon Meditations for Martin I":"painting","Garage, Bronx Golf Center":"painting",
"The Staten Island Ferry":"painting","Opening the Treasure Box":"object","Building A":"building","Girl with Flowers":"painting"}
dgc,pgc = bfs("gc")
def tier(d): return 6
mus=[]
for code,name,boro,st,real,tr in M:
    assert len(tr)==6
    d=dgc[st]
    mus.append(dict(code=code,name=name,borough=boro,station=st,stopsFromGrandCentral=d,
        treasuresInPlay=tier(d),terminus=(len(adj[st])==1),boardRoute=path(pgc,st),realRoute=real,
        treasures=[dict(name=a,note=b,kind=KIND.get(a,KIND_DEFAULT[code])) for a,b in tr]))
dist={}
for m in mus:
    d,_=bfs(m["station"])
    dist[m["code"]]={n["code"]:d[n["station"]] for n in mus}
data=dict(start="gc",rules=dict(dice=1,rounds=30,noDoublingBackWithinMove=True,movesTakeShortestRoute=True,mayStayAndCollectAgain=True,roundsConfigurable=True,endWhenTreasuresGone=True,exactRollForThroughMuseums=True,anyRollReachesTerminus=True,collectByDiceRoll=True,maxTreasuresPerMuseum=6),
 stations=[dict(id=k,name=v,museums=[m["code"] for m in mus if m["station"]==k]) for k,v in S.items()],
 lines=[dict(id=i,name=n,trains=t,color=c,stops=s) for i,n,t,c,s in L],
 museums=mus,museumDistances=dist)
json.dump(data,open("nyc_museum_game_data.json","w"),indent=1,ensure_ascii=False)

o=[]
o.append("# Museum game: museums, treasures and subway board\n")
o.append(f"{len(mus)} museums, {6*len(mus)} named treasures, {len(S)} stations on {len(L)} lines. Everyone starts at Grand Central. One stop is one space; changing lines at a shared station is free.\n")
o.append("## Museums at a glance\n")
o.append("Sorted by distance from Grand Central. \"In play\" is a suggested number of treasures to draw at random from the five listed for each museum, so that farther museums pay more.\n")
o.append("| Code | Museum | Borough | Station | Stops | In play |\n|---|---|---|---|---|---|")
for m in sorted(mus,key=lambda m:m["stopsFromGrandCentral"]):
    o.append(f"| {m['code']} | {m['name']} | {m['borough']} | {S[m['station']]} | {m['stopsFromGrandCentral']} | {m['treasuresInPlay']} |")
o.append(f"\nTotal treasures in play with this scaling: {sum(m['treasuresInPlay'] for m in mus)}.\n")
o.append("## Treasures\n")
for m in mus:
    o.append(f"### {m['name']}\n")
    for i,t in enumerate(m["treasures"],1): o.append(f"{i}. **{t['name']}**: {t['note']}")
    o.append("")
o.append("## The subway board\n")
o.append("Real stations in their real order; some stops are left out to keep the board small.\n")
for i,n,t,c,s in L:
    o.append(f"**{n} ({t})**: "+"; ".join(S[x]+(" ["+", ".join(m['code'] for m in mus if m['station']==x)+"]" if any(m['station']==x for m in mus) else "") for x in s)+"\n")
hubs=[k for k in S if sum(k in s for *_,s in L)>1]
o.append("**Transfer stations**: "+"; ".join(S[h] for h in hubs)+"\n")
o.append("## Fastest routes from Grand Central\n")
o.append("| Museum | On the board | In real life |\n|---|---|---|")
for m in sorted(mus,key=lambda m:m["stopsFromGrandCentral"]):
    o.append(f"| {m['name']} | {' > '.join(S[x] for x in m['boardRoute'][1:])} | {m['realRoute']} |")
o.append("\n## Stops between museums\n")
o.append("Fewest stops on the board between each pair.\n")
codes=[m["code"] for m in mus]
o.append("| | "+" | ".join(codes)+" |\n|"+"---|"*(len(codes)+1))
for a in codes: o.append(f"| **{a}** | "+" | ".join("" if a==b else str(dist[a][b]) for b in codes)+" |")
o.append("\n## Notes\n")
o.append("* Two museums are placed one station away from their true nearest stop so that each has its own space: the Met at 77 St (86 St is equally close) and The New York Historical at 72 St (81 St is closer).\n* The National September 11 Memorial and Museum is left out on purpose; collecting treasures there felt wrong for the tone of a game.\n* The Bronx Museum of the Arts is under renovation and shows its collection in rotation; the Studio Museum's collection display also rotates.\n* The Studio Museum sits at the board's 125 St on the Eighth Avenue line; in real life the 2 or 3 stop at 125 St and Lenox Avenue is closer.\n* Staten Island is two spaces from Bowling Green: the ferry to St George, then the S40 bus to Snug Harbor.\n* Museums rotate what is on view. Check each treasure against the museum's website before the game goes public.")
open("museum_game_data.md","w").write("\n".join(o)+"\n")
print("stations",len(S)); 
for m in sorted(mus,key=lambda m:m["stopsFromGrandCentral"]): print(m["code"],m["stopsFromGrandCentral"],m["treasuresInPlay"])
print(max(max(v.values()) for v in dist.values()))

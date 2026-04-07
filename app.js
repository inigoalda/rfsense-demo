// ═══════════════════════════════════════════════════════════════════
//  RF SENSE — Wave-Based Sensing Demo
//  Approach 1: Multi-Antenna DoA Estimation (4 antennas, device tracking)
//  Approach 2: CSI-Based WiFi Sensing (person outline detection)
// ═══════════════════════════════════════════════════════════════════

(function () {
    "use strict";

    // ── Constants ──
    const ROOM = { width: 8, height: 3.2, depth: 6 }; // metres
    const ANTENNA_POSITIONS = [
        new THREE.Vector3(-ROOM.width / 2 + 0.15, ROOM.height - 0.05, -ROOM.depth / 2 + 0.15),
        new THREE.Vector3(ROOM.width / 2 - 0.15, ROOM.height - 0.05, -ROOM.depth / 2 + 0.15),
        new THREE.Vector3(ROOM.width / 2 - 0.15, ROOM.height - 0.05, ROOM.depth / 2 - 0.15),
        new THREE.Vector3(-ROOM.width / 2 + 0.15, ROOM.height - 0.05, ROOM.depth / 2 - 0.15),
    ];

    // ── Unified People: each person has body outline, devices, and CSI effects ──
    const PEOPLE = [
        {
            id: "person-1", label: "Person A", bodyColor: 0x7b61ff, bodyWidth: 0.45,
            startX: -1.8, startZ: 0.5,
            phaseX: 0.0, phaseZ: 1.2, speedX: 0.14, speedZ: 0.11, ampX: 2.2, ampZ: 1.6,
            devices: [
                { id: "phone-1", type: "phone", label: "iPhone 15 Pro", icon: "📱", color: 0x00d4ff, mac: "A4:83:E7:2F:xx:xx", freq: "2.4 GHz", offset: { x: 0.18, y: 1.0, z: 0.1 } },
                { id: "watch-1", type: "watch", label: "Apple Watch Ultra", icon: "⌚", color: 0xff9100, mac: "DC:A6:32:1B:xx:xx", freq: "2.4 GHz", offset: { x: -0.30, y: 1.05, z: 0 } },
                { id: "airpods-1", type: "airpods", label: "AirPods Pro 2", icon: "🎧", color: 0xe040fb, mac: "F0:18:98:4D:xx:xx", freq: "BLE", offset: { x: 0, y: 1.7, z: 0 } },
            ],
        },
        {
            id: "person-2", label: "Person B", bodyColor: 0x00d4ff, bodyWidth: 0.42,
            startX: 1.5, startZ: -1.0,
            phaseX: 2.5, phaseZ: 0.8, speedX: 0.12, speedZ: 0.15, ampX: 1.8, ampZ: 1.4,
            devices: [
                { id: "phone-2", type: "phone", label: "Galaxy S24", icon: "📱", color: 0x00e676, mac: "B8:27:EB:3A:xx:xx", freq: "5 GHz", offset: { x: -0.15, y: 0.95, z: 0.1 } },
                { id: "watch-2", type: "watch", label: "Galaxy Watch 6", icon: "⌚", color: 0xffd740, mac: "E4:5F:01:8C:xx:xx", freq: "BLE", offset: { x: 0.30, y: 1.0, z: 0 } },
            ],
        },
        {
            id: "person-3", label: "Person C", bodyColor: 0x00e676, bodyWidth: 0.44,
            startX: 0.2, startZ: 1.5,
            phaseX: 4.0, phaseZ: 3.0, speedX: 0.10, speedZ: 0.13, ampX: 2.5, ampZ: 1.2,
            devices: [
                { id: "phone-3", type: "phone", label: "Pixel 9 Pro", icon: "📱", color: 0x40c4ff, mac: "3C:5A:B4:01:xx:xx", freq: "5 GHz", offset: { x: 0.2, y: 1.05, z: 0.08 } },
                { id: "airpods-2", type: "airpods", label: "Galaxy Buds3 Pro", icon: "🎧", color: 0xff6e40, mac: "58:CB:52:7E:xx:xx", freq: "BLE", offset: { x: 0, y: 1.68, z: 0 } },
            ],
        },
        {
            id: "person-4", label: "Person D", bodyColor: 0xff9100, bodyWidth: 0.40,
            startX: -0.8, startZ: -1.8,
            phaseX: 1.5, phaseZ: 4.5, speedX: 0.11, speedZ: 0.09, ampX: 2.0, ampZ: 1.8,
            devices: [
                { id: "phone-4", type: "phone", label: "iPhone 16", icon: "📱", color: 0x64b5f6, mac: "A0:D3:7A:22:xx:xx", freq: "2.4 GHz", offset: { x: 0.16, y: 1.0, z: 0.1 } },
                { id: "watch-3", type: "watch", label: "Apple Watch SE", icon: "⌚", color: 0x80cbc4, mac: "D0:03:4B:9E:xx:xx", freq: "BLE", offset: { x: -0.28, y: 1.02, z: 0 } },
            ],
        },
        {
            id: "person-5", label: "Person E", bodyColor: 0xe040fb, bodyWidth: 0.43,
            startX: 2.5, startZ: 1.8,
            phaseX: 3.2, phaseZ: 0.3, speedX: 0.13, speedZ: 0.12, ampX: 1.6, ampZ: 1.5,
            devices: [
                { id: "phone-5", type: "phone", label: "Galaxy S25 Ultra", icon: "📱", color: 0xa5d6a7, mac: "B4:F1:DA:5C:xx:xx", freq: "5 GHz", offset: { x: -0.18, y: 0.98, z: 0.1 } },
                { id: "airpods-3", type: "airpods", label: "AirPods 4", icon: "🎧", color: 0xce93d8, mac: "F8:E0:79:41:xx:xx", freq: "BLE", offset: { x: 0, y: 1.7, z: 0 } },
            ],
        },
    ];

    // Flat list of all devices (derived from PEOPLE)
    const ALL_DEVICES = PEOPLE.flatMap(p => p.devices);

    // ── State ──
    let currentMode = "doa"; // doa | csi | both
    let clock = new THREE.Clock();
    let scene, camera, renderer, controls;
    let roomGroup, antennaObjects = [], deviceObjects = [], peopleObjects = [];
    let doaLines = [], doaRings = [];
    let csiHeatmapCtx, csiChartData = [];
    let frameCount = 0;
    let wifiAPObjects = [];

    // ═══════════════════ INIT ═══════════════════
    function init() {
        // Renderer
        const canvas = document.getElementById("canvas3d");
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1;

        // Scene
        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x080c14);
        scene.fog = new THREE.FogExp2(0x080c14, 0.035);

        // Camera
        camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
        camera.position.set(7, 5.5, 8);

        // Controls
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.target.set(0, 1.2, 0);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.maxPolarAngle = Math.PI / 2.05;
        controls.minDistance = 4;
        controls.maxDistance = 18;
        controls.update();

        buildRoom();
        buildAntennas();
        buildWiFiAPs();
        buildPeople();
        buildDoAVisualization();
        buildLights();
        buildCSIChart();
        setupUI();

        window.addEventListener("resize", onResize);
        animate();
    }

    // ═══════════════════ ROOM ═══════════════════
    function buildRoom() {
        roomGroup = new THREE.Group();

        // Floor
        const floorGeo = new THREE.PlaneGeometry(ROOM.width, ROOM.depth);
        const floorMat = new THREE.MeshStandardMaterial({
            color: 0x0d1220, roughness: 0.85, metalness: 0.1,
        });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        roomGroup.add(floor);

        // Floor grid
        const gridHelper = new THREE.GridHelper(Math.max(ROOM.width, ROOM.depth), 20, 0x1a2540, 0x111a2e);
        gridHelper.position.y = 0.005;
        roomGroup.add(gridHelper);

        // Walls (transparent / wireframe feel)
        const wallMat = new THREE.MeshStandardMaterial({
            color: 0x1a2540, transparent: true, opacity: 0.12,
            side: THREE.DoubleSide, roughness: 0.9,
        });
        const wallEdgeMat = new THREE.LineBasicMaterial({ color: 0x2a3a5a, transparent: true, opacity: 0.5 });

        // Back wall
        addWall(ROOM.width, ROOM.height, 0, ROOM.height / 2, -ROOM.depth / 2, 0, 0, wallMat, wallEdgeMat);
        // Left wall
        addWall(ROOM.depth, ROOM.height, -ROOM.width / 2, ROOM.height / 2, 0, Math.PI / 2, 0, wallMat, wallEdgeMat);
        // Right wall
        addWall(ROOM.depth, ROOM.height, ROOM.width / 2, ROOM.height / 2, 0, -Math.PI / 2, 0, wallMat, wallEdgeMat);
        // Front wall (more transparent)
        const frontMat = wallMat.clone();
        frontMat.opacity = 0.04;
        addWall(ROOM.width, ROOM.height, 0, ROOM.height / 2, ROOM.depth / 2, Math.PI, 0, frontMat, wallEdgeMat);

        // Ceiling edges
        const ceilEdges = [
            [[-ROOM.width / 2, ROOM.height, -ROOM.depth / 2], [ROOM.width / 2, ROOM.height, -ROOM.depth / 2]],
            [[ROOM.width / 2, ROOM.height, -ROOM.depth / 2], [ROOM.width / 2, ROOM.height, ROOM.depth / 2]],
            [[ROOM.width / 2, ROOM.height, ROOM.depth / 2], [-ROOM.width / 2, ROOM.height, ROOM.depth / 2]],
            [[-ROOM.width / 2, ROOM.height, ROOM.depth / 2], [-ROOM.width / 2, ROOM.height, -ROOM.depth / 2]],
        ];
        ceilEdges.forEach(([a, b]) => {
            const geo = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(...a), new THREE.Vector3(...b)
            ]);
            roomGroup.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x2a3a5a, opacity: 0.6, transparent: true })));
        });

        // Vertical edges
        const corners = [
            [-ROOM.width / 2, -ROOM.depth / 2],
            [ROOM.width / 2, -ROOM.depth / 2],
            [ROOM.width / 2, ROOM.depth / 2],
            [-ROOM.width / 2, ROOM.depth / 2],
        ];
        corners.forEach(([x, z]) => {
            const geo = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(x, 0, z), new THREE.Vector3(x, ROOM.height, z)
            ]);
            roomGroup.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x2a3a5a, opacity: 0.4, transparent: true })));
        });

        // Floor markings (measurement labels)
        addFloorLabel("8m", 0, 0.01, ROOM.depth / 2 + 0.3, 0);
        addFloorLabel("6m", -ROOM.width / 2 - 0.3, 0.01, 0, Math.PI / 2);

        // ── Room Furniture for context ──
        // Desk
        addBox(1.4, 0.74, 0.7, -2.8, 0.37, -2.2, 0x1a2540, 0.5);
        // Chair
        addBox(0.5, 0.45, 0.5, -2.8, 0.225, -1.4, 0x15202f, 0.3);
        // Sofa
        addBox(2.0, 0.5, 0.8, 2.5, 0.25, 2.0, 0x1a2540, 0.5);
        addBox(2.0, 0.45, 0.15, 2.5, 0.72, 2.35, 0x15202f, 0.4); // backrest
        // Coffee table
        addBox(0.9, 0.38, 0.5, 2.5, 0.19, 1.2, 0x12192a, 0.4);
        // Bookshelf
        addBox(1.2, 1.8, 0.35, 3.5, 0.9, -2.6, 0x1a2540, 0.4);

        scene.add(roomGroup);
    }

    function addWall(w, h, x, y, z, ry, rz, mat, edgeMat) {
        const geo = new THREE.PlaneGeometry(w, h);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, y, z);
        mesh.rotation.y = ry;
        if (rz) mesh.rotation.z = rz;
        roomGroup.add(mesh);

        // Edge outline
        const edges = new THREE.EdgesGeometry(geo);
        const line = new THREE.LineSegments(edges, edgeMat);
        line.position.copy(mesh.position);
        line.rotation.copy(mesh.rotation);
        roomGroup.add(line);
    }

    function addFloorLabel(text, x, y, z) {
        // Simple sprite label
        const canvas = document.createElement("canvas");
        canvas.width = 128; canvas.height = 48;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#3a4a6a";
        ctx.font = "bold 24px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(text, 64, 32);
        const tex = new THREE.CanvasTexture(canvas);
        const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.6 });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.position.set(x, y + 0.15, z);
        sprite.scale.set(1.2, 0.45, 1);
        roomGroup.add(sprite);
    }

    function addBox(w, h, d, x, y, z, color, opacity) {
        const geo = new THREE.BoxGeometry(w, h, d);
        const mat = new THREE.MeshStandardMaterial({
            color, transparent: true, opacity: opacity || 0.5,
            roughness: 0.9, metalness: 0.1
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        roomGroup.add(mesh);

        // Edge wireframe
        const edges = new THREE.EdgesGeometry(geo);
        const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
            color: 0x2a3a5a, transparent: true, opacity: 0.3
        }));
        line.position.copy(mesh.position);
        roomGroup.add(line);
    }

    // ═══════════════════ ANTENNAS ═══════════════════
    function buildAntennas() {
        ANTENNA_POSITIONS.forEach((pos, i) => {
            const group = new THREE.Group();
            group.position.copy(pos);

            // Antenna body
            const bodyGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.22, 8);
            const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a3a5a, metalness: 0.8, roughness: 0.2 });
            const body = new THREE.Mesh(bodyGeo, bodyMat);
            group.add(body);

            // Antenna tip
            const tipGeo = new THREE.SphereGeometry(0.04, 8, 8);
            const tipMat = new THREE.MeshStandardMaterial({ color: 0x00d4ff, emissive: 0x00d4ff, emissiveIntensity: 0.8 });
            const tip = new THREE.Mesh(tipGeo, tipMat);
            tip.position.y = -0.14;
            group.add(tip);

            // Mounting bracket
            const bracketGeo = new THREE.BoxGeometry(0.15, 0.04, 0.15);
            const bracketMat = new THREE.MeshStandardMaterial({ color: 0x1a2a3a, metalness: 0.6, roughness: 0.4 });
            const bracket = new THREE.Mesh(bracketGeo, bracketMat);
            bracket.position.y = 0.13;
            group.add(bracket);

            // Glow ring
            const ringGeo = new THREE.RingGeometry(0.1, 0.14, 32);
            const ringMat = new THREE.MeshBasicMaterial({
                color: 0x00d4ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide
            });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.rotation.x = Math.PI / 2;
            ring.position.y = -0.18;
            group.add(ring);

            // Label
            const label = makeTextSprite(`ANT-${i + 1}`, { color: "#00d4ff", size: 20 });
            label.position.set(0, -0.4, 0);
            label.scale.set(0.6, 0.22, 1);
            group.add(label);

            scene.add(group);
            antennaObjects.push({ group, tip, ring });
        });
    }

    // ═══════════════════ WIFI ACCESS POINTS (CSI TX/RX) ═══════════════════
    function buildWiFiAPs() {
        const apPositions = [
            { pos: new THREE.Vector3(-ROOM.width / 2 + 0.1, 2.2, 0), label: "TX-1", role: "tx" },
            { pos: new THREE.Vector3(ROOM.width / 2 - 0.1, 2.2, 0), label: "RX-1", role: "rx" },
            { pos: new THREE.Vector3(0, 2.2, -ROOM.depth / 2 + 0.1), label: "TX-2", role: "tx" },
            { pos: new THREE.Vector3(0, 2.2, ROOM.depth / 2 - 0.1), label: "RX-2", role: "rx" },
        ];

        apPositions.forEach(ap => {
            const group = new THREE.Group();
            group.position.copy(ap.pos);

            // AP box
            const boxGeo = new THREE.BoxGeometry(0.2, 0.06, 0.14);
            const boxMat = new THREE.MeshStandardMaterial({
                color: ap.role === "tx" ? 0x7b61ff : 0x00d4ff,
                metalness: 0.7, roughness: 0.3
            });
            const box = new THREE.Mesh(boxGeo, boxMat);
            group.add(box);

            // LED indicator
            const ledGeo = new THREE.SphereGeometry(0.015, 8, 8);
            const ledMat = new THREE.MeshBasicMaterial({
                color: ap.role === "tx" ? 0x7b61ff : 0x00d4ff,
                transparent: true, opacity: 0.9
            });
            const led = new THREE.Mesh(ledGeo, ledMat);
            led.position.set(0.07, 0.035, 0);
            group.add(led);

            // Label
            const label = makeTextSprite(ap.label, {
                color: ap.role === "tx" ? "#7b61ff" : "#00d4ff",
                size: 16
            });
            label.position.set(0, -0.2, 0);
            label.scale.set(0.5, 0.18, 1);
            group.add(label);

            group.visible = false; // only visible in CSI mode
            scene.add(group);
            wifiAPObjects.push({ group, led, role: ap.role, pos: ap.pos });
        });

        // CSI link lines between TX-RX pairs (dashed)
        for (let i = 0; i < apPositions.length; i += 2) {
            const txPos = apPositions[i].pos;
            const rxPos = apPositions[i + 1].pos;
            const geo = new THREE.BufferGeometry().setFromPoints([txPos.clone(), rxPos.clone()]);
            const mat = new THREE.LineDashedMaterial({
                color: 0x7b61ff, transparent: true, opacity: 0.15,
                dashSize: 0.15, gapSize: 0.1
            });
            const line = new THREE.Line(geo, mat);
            line.computeLineDistances();
            line.visible = false;
            scene.add(line);
            wifiAPObjects.push({ line, isLink: true });
        }
    }

    // ═══════════════════ UNIFIED PEOPLE (body + devices + CSI effects) ═══════════════════
    function buildPeople() {
        PEOPLE.forEach((person, pi) => {
            const rootGroup = new THREE.Group();
            rootGroup.position.set(person.startX, 0, person.startZ);

            // ── Body outline (visible in CSI + Combined, hidden in DoA) ──
            const bodyGroup = new THREE.Group();
            const bodyParts = createBodyOutline(person.bodyColor, person.bodyWidth);
            bodyParts.forEach(part => bodyGroup.add(part));
            rootGroup.add(bodyGroup);

            // CSI detection field ring on ground
            const fieldGeo = new THREE.RingGeometry(0.6, 0.65, 48);
            const fieldMat = new THREE.MeshBasicMaterial({
                color: person.bodyColor, transparent: true, opacity: 0.2, side: THREE.DoubleSide
            });
            const field = new THREE.Mesh(fieldGeo, fieldMat);
            field.rotation.x = -Math.PI / 2;
            field.position.y = 0.01;
            bodyGroup.add(field);

            // Pulsing CSI wave rings
            const waveRings = [];
            for (let r = 0; r < 3; r++) {
                const wGeo = new THREE.RingGeometry(0.3 + r * 0.4, 0.32 + r * 0.4, 48);
                const wMat = new THREE.MeshBasicMaterial({
                    color: person.bodyColor, transparent: true, opacity: 0.15 - r * 0.04, side: THREE.DoubleSide
                });
                const wMesh = new THREE.Mesh(wGeo, wMat);
                wMesh.rotation.x = -Math.PI / 2;
                wMesh.position.y = 0.02;
                bodyGroup.add(wMesh);
                waveRings.push(wMesh);
            }

            // Person label (shown in CSI + Combined)
            const personLabel = makeTextSprite(person.label, {
                color: "#" + new THREE.Color(person.bodyColor).getHexString(),
                size: 18, bg: "rgba(10,14,23,0.85)"
            });
            personLabel.position.set(0, 2.1, 0);
            personLabel.scale.set(0.8, 0.25, 1);
            bodyGroup.add(personLabel);

            // ── Device icons (visible in DoA + Combined, hidden in CSI) ──
            const devicesGroup = new THREE.Group();
            const deviceRefs = [];
            person.devices.forEach((dev) => {
                const devGroup = new THREE.Group();
                devGroup.position.set(dev.offset.x, dev.offset.y, dev.offset.z);

                const canvas = document.createElement("canvas");
                canvas.width = 128; canvas.height = 128;
                const ctx = canvas.getContext("2d");
                const c = new THREE.Color(dev.color);
                const gradient = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
                gradient.addColorStop(0, `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},0.5)`);
                gradient.addColorStop(1, `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},0)`);
                ctx.fillStyle = gradient;
                ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2); ctx.fill();
                ctx.font = "52px serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(dev.icon, 64, 64);

                const tex = new THREE.CanvasTexture(canvas);
                const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
                const sprite = new THREE.Sprite(spriteMat);
                sprite.scale.set(0.45, 0.45, 1);
                devGroup.add(sprite);

                const label = makeTextSprite(dev.label, { color: "#" + c.getHexString(), size: 14, bg: "rgba(10,14,23,0.8)" });
                label.position.set(0, -0.3, 0);
                label.scale.set(0.75, 0.2, 1);
                devGroup.add(label);

                devicesGroup.add(devGroup);
                deviceRefs.push({ ...dev, devGroup, sprite, personIdx: pi });
            });
            rootGroup.add(devicesGroup);

            // Ground shadow
            const shadowGeo = new THREE.RingGeometry(0.15, 0.4, 48);
            const shadowMat = new THREE.MeshBasicMaterial({
                color: 0x3a5a8a, transparent: true, opacity: 0.08, side: THREE.DoubleSide
            });
            const shadow = new THREE.Mesh(shadowGeo, shadowMat);
            shadow.rotation.x = -Math.PI / 2;
            shadow.position.y = 0.01;
            rootGroup.add(shadow);

            scene.add(rootGroup);

            const personObj = {
                ...person,
                group: rootGroup,
                bodyGroup,
                devicesGroup,
                bodyParts,
                waveRings,
                deviceRefs,
                walkCycle: 0,
            };
            peopleObjects.push(personObj);

            // Flat device list for DoA lines and side panel
            deviceRefs.forEach(d => {
                deviceObjects.push({
                    ...d,
                    group: d.devGroup,
                    personGroup: rootGroup,
                    rssi: -40 - Math.random() * 20,
                });
            });
        });

        // Set initial visibility
        setMode(currentMode);
    }

    function createBodyOutline(color, width) {
        const parts = [];
        const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 });
        const glowMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12 });

        function tube(from, to, radius) {
            const dir = new THREE.Vector3().subVectors(to, from);
            const len = dir.length();
            const geo = new THREE.CylinderGeometry(radius, radius, len, 8);
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.copy(from).lerp(to, 0.5);
            mesh.lookAt(to);
            mesh.rotateX(Math.PI / 2);
            parts.push(mesh);

            const gGeo = new THREE.CylinderGeometry(radius * 2, radius * 2, len, 8);
            const gMesh = new THREE.Mesh(gGeo, glowMat);
            gMesh.position.copy(mesh.position);
            gMesh.rotation.copy(mesh.rotation);
            parts.push(gMesh);
        }

        const hw = width / 2;
        // Head
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), mat);
        head.position.set(0, 1.7, 0);
        parts.push(head);
        const headGlow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), glowMat);
        headGlow.position.set(0, 1.7, 0);
        parts.push(headGlow);

        // Torso
        tube(new THREE.Vector3(0, 1.55, 0), new THREE.Vector3(0, 1.0, 0), 0.035);
        // Shoulders
        tube(new THREE.Vector3(-hw, 1.45, 0), new THREE.Vector3(hw, 1.45, 0), 0.03);
        // Left arm
        tube(new THREE.Vector3(-hw, 1.45, 0), new THREE.Vector3(-hw - 0.1, 1.05, 0), 0.025);
        // Right arm
        tube(new THREE.Vector3(hw, 1.45, 0), new THREE.Vector3(hw + 0.1, 1.05, 0), 0.025);
        // Hips
        tube(new THREE.Vector3(-hw * 0.6, 1.0, 0), new THREE.Vector3(hw * 0.6, 1.0, 0), 0.03);
        // Left leg
        tube(new THREE.Vector3(-hw * 0.6, 1.0, 0), new THREE.Vector3(-hw * 0.7, 0.15, 0), 0.028);
        // Right leg
        tube(new THREE.Vector3(hw * 0.6, 1.0, 0), new THREE.Vector3(hw * 0.7, 0.15, 0), 0.028);

        return parts;
    }

    // ═══════════════════ DOA VISUALIZATION ═══════════════════
    function buildDoAVisualization() {
        // Lines from each antenna to each device
        ANTENNA_POSITIONS.forEach((antPos, ai) => {
            ALL_DEVICES.forEach((dev, di) => {
                const geo = new THREE.BufferGeometry().setFromPoints([antPos.clone(), new THREE.Vector3(0, 1, 0)]);
                const mat = new THREE.LineBasicMaterial({
                    color: dev.color, transparent: true, opacity: 0.12
                });
                const line = new THREE.Line(geo, mat);
                scene.add(line);
                doaLines.push({ line, antIdx: ai, devIdx: di });
            });
        });

        // Confidence rings on floor for each device
        ALL_DEVICES.forEach((dev) => {
            const ringGeo = new THREE.RingGeometry(0.18, 0.21, 48);
            const ringMat = new THREE.MeshBasicMaterial({
                color: dev.color, transparent: true, opacity: 0.25, side: THREE.DoubleSide
            });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.015;
            scene.add(ring);
            doaRings.push(ring);
        });
    }

    // ═══════════════════ LIGHTS ═══════════════════
    function buildLights() {
        const ambient = new THREE.AmbientLight(0x1a2a4a, 0.5);
        scene.add(ambient);

        const hemi = new THREE.HemisphereLight(0x2040a0, 0x0d1220, 0.6);
        scene.add(hemi);

        // Soft overhead
        const dirLight = new THREE.DirectionalLight(0x4080ff, 0.4);
        dirLight.position.set(2, 6, 3);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.set(1024, 1024);
        scene.add(dirLight);

        // Point lights at antennas
        ANTENNA_POSITIONS.forEach(pos => {
            const pl = new THREE.PointLight(0x00d4ff, 0.15, 4);
            pl.position.copy(pos);
            scene.add(pl);
        });
    }

    // ═══════════════════ CSI CHART ═══════════════════
    function buildCSIChart() {
        const canvas = document.getElementById("csi-chart");
        canvas.width = 280; canvas.height = 200;
        csiHeatmapCtx = canvas.getContext("2d");
        // Initialize data
        for (let i = 0; i < 64; i++) {
            csiChartData.push(new Array(30).fill(0));
        }
    }

    function updateCSIChart(t) {
        const ctx = csiHeatmapCtx;
        if (!ctx) return;
        ctx.clearRect(0, 0, 280, 200);

        // Shift data left & add new column
        const topPad = 25;
        const subcarriers = 64;
        const timeSlots = 30;

        for (let s = 0; s < subcarriers; s++) {
            csiChartData[s].shift();
            // Simulate CSI amplitude — multipath influenced by person positions
            let val = 0.3 + 0.15 * Math.sin(t * 2 + s * 0.3);
            peopleObjects.forEach(p => {
                const dist = Math.abs(p.group.position.x) + Math.abs(p.group.position.z);
                val += 0.25 * Math.sin(t * 3.5 + s * 0.15 + dist) * Math.cos(t * 1.2 + s * 0.08);
            });
            val = Math.max(0, Math.min(1, val + 0.1 * Math.sin(t * 5 + s * 0.5)));
            csiChartData[s].push(val);
        }

        // Draw heatmap
        const cellW = 280 / timeSlots;
        const cellH = (200 - topPad) / subcarriers;
        for (let s = 0; s < subcarriers; s++) {
            for (let ti = 0; ti < timeSlots; ti++) {
                const v = csiChartData[s][ti];
                const r = Math.min(255, v * 300) | 0;
                const g = Math.min(255, v * 180) | 0;
                const b = (180 + v * 75) | 0;
                ctx.fillStyle = `rgb(${r},${g},${b})`;
                ctx.fillRect(ti * cellW, topPad + s * cellH, cellW + 0.5, cellH + 0.5);
            }
        }

        // Axis labels
        ctx.fillStyle = "#4a5a7a";
        ctx.font = "9px 'Segoe UI', sans-serif";
        ctx.fillText("Subcarrier", 220, topPad + subcarriers * cellH + 12);
        ctx.save();
        ctx.translate(8, topPad + 40);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText("Freq →", 0, 0);
        ctx.restore();
    }

    // ═══════════════════ UI ═══════════════════
    function setupUI() {
        // Tab buttons
        document.querySelectorAll(".tab-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                setMode(btn.dataset.mode);
            });
        });
        updateSidePanel();
    }

    function setMode(mode) {
        currentMode = mode;
        const showDoA = mode === "doa" || mode === "both";
        const showCSI = mode === "csi" || mode === "both";

        // Toggle body vs devices per person
        peopleObjects.forEach(p => {
            p.group.visible = true; // root always visible — people always walk
            p.bodyGroup.visible = showCSI;     // body outline only in CSI / Combined
            p.devicesGroup.visible = showDoA;  // device icons only in DoA / Combined
        });

        doaLines.forEach(d => d.line.visible = showDoA);
        doaRings.forEach(r => r.visible = showDoA);
        wifiAPObjects.forEach(o => {
            if (o.group) o.group.visible = showCSI;
            if (o.isLink) o.line.visible = showCSI;
        });
        document.getElementById("csi-overlay").style.display = showCSI ? "block" : "none";
        updateSidePanel();
    }

    function updateSidePanel() {
        const panel = document.getElementById("side-panel");
        if (currentMode === "doa" || currentMode === "both") {
            let html = `<h2>📡 Detected Devices</h2>`;
            peopleObjects.forEach((person) => {
                const pPos = person.group.position;
                html += `<div style="margin-bottom:4px;padding:6px 10px;background:rgba(255,255,255,0.02);border-radius:8px;border-left:3px solid #3a5a8a">
                    <div style="font-size:12px;font-weight:700;color:#8892a4;margin-bottom:6px">👤 ${person.label} — (${pPos.x.toFixed(1)}, ${pPos.z.toFixed(1)}) m</div>`;
                person.deviceRefs.forEach(d => {
                    const devObj = deviceObjects.find(o => o.id === d.id);
                    const rssi = devObj ? devObj.rssi.toFixed(0) : "-??";
                    html += `
                    <div class="device-card">
                        <span class="device-icon">${d.icon}</span>
                        <div class="device-info">
                            <div class="device-name">${d.label}</div>
                            <div class="device-meta">${d.mac} · ${d.freq} · ${rssi} dBm</div>
                        </div>
                        <div class="device-signal"></div>
                    </div>`;
                });
                html += `</div>`;
            });

            html += `<div class="legend">
                <div class="legend-item"><div class="legend-color" style="background:#00d4ff"></div> 2.4 GHz</div>
                <div class="legend-item"><div class="legend-color" style="background:#00e676"></div> 5 GHz</div>
                <div class="legend-item"><div class="legend-color" style="background:#e040fb"></div> BLE</div>
            </div>`;

            if (currentMode === "both") html += `<hr style="border-color:rgba(255,255,255,0.05);margin:16px 0">`;

            if (currentMode === "both" || currentMode === "csi") {
                html += buildCSIPanel();
            }
            panel.innerHTML = html;
        } else {
            // CSI-only panel
            panel.innerHTML = buildCSIPanel();
        }
    }

    function buildCSIPanel() {
        let html = `<h2>🌊 WiFi CSI Sensing</h2>`;
        html += `
            <div class="wifi-info-card">
                <h3>Channel State Information</h3>
                <p>Using 802.11n/ac CSI feedback to detect human presence and motion. 
                Each WiFi link captures amplitude/phase across 64 OFDM subcarriers at 100 Hz sampling rate.</p>
            </div>
            <div class="wifi-info-card">
                <h3>Sensing Configuration</h3>
                <div class="stat-row"><span class="stat-label">Protocol</span><span class="stat-value">802.11ac</span></div>
                <div class="stat-row"><span class="stat-label">Bandwidth</span><span class="stat-value">80 MHz</span></div>
                <div class="stat-row"><span class="stat-label">Subcarriers</span><span class="stat-value">64 OFDM</span></div>
                <div class="stat-row"><span class="stat-label">Sample Rate</span><span class="stat-value">100 Hz</span></div>
                <div class="stat-row"><span class="stat-label">TX Antennas</span><span class="stat-value">2 × 2 MIMO</span></div>
                <div class="stat-row"><span class="stat-label">Resolution</span><span class="stat-value">~15 cm</span></div>
            </div>`;
        peopleObjects.forEach(p => {
            html += `
                <div class="wifi-info-card">
                    <h3>${p.label} — Detected</h3>
                    <div class="stat-row"><span class="stat-label">Status</span><span class="stat-value" style="color:#00e676">Moving</span></div>
                    <div class="stat-row"><span class="stat-label">Position</span><span class="stat-value">(${p.group.position.x.toFixed(1)}, ${p.group.position.z.toFixed(1)}) m</span></div>
                    <div class="stat-row"><span class="stat-label">Velocity</span><span class="stat-value">${(0.5 + Math.random() * 0.8).toFixed(2)} m/s</span></div>
                    <div class="stat-row"><span class="stat-label">Confidence</span><span class="stat-value">${(85 + Math.random() * 14).toFixed(0)}%</span></div>
                </div>`;
        });
        return html;
    }

    // ═══════════════════ ANIMATION ═══════════════════
    function animate() {
        requestAnimationFrame(animate);
        const dt = clock.getDelta();
        const t = clock.getElapsedTime();
        frameCount++;

        controls.update();

        // ── Update all people (always — they walk in every mode) ──
        peopleObjects.forEach((person, pi) => {
            // Move the person on a smooth path
            const x = person.startX + person.ampX * Math.sin(t * person.speedX + person.phaseX) + 0.3 * Math.sin(t * 0.07 + pi);
            const z = person.startZ + person.ampZ * Math.cos(t * person.speedZ + person.phaseZ) + 0.2 * Math.cos(t * 0.09 + pi * 2);
            person.group.position.x = Math.max(-ROOM.width / 2 + 0.6, Math.min(ROOM.width / 2 - 0.6, x));
            person.group.position.z = Math.max(-ROOM.depth / 2 + 0.6, Math.min(ROOM.depth / 2 - 0.6, z));

            // Walking sway
            person.walkCycle = (person.walkCycle || 0) + 0.04;
            person.group.rotation.z = Math.sin(person.walkCycle * 3) * 0.012;

            // Face walking direction
            const dx = person.ampX * Math.cos(t * person.speedX + person.phaseX) * person.speedX;
            const dz = -person.ampZ * Math.sin(t * person.speedZ + person.phaseZ) * person.speedZ;
            if (Math.abs(dx) > 0.005 || Math.abs(dz) > 0.005) {
                const angle = Math.atan2(dx, dz);
                person.group.rotation.y += (angle - person.group.rotation.y) * 0.04;
            }

            // Subtle device bob
            person.deviceRefs.forEach((d, di) => {
                d.devGroup.position.y = d.offset.y + 0.02 * Math.sin(t * 2.5 + di * 1.5);
            });

            // CSI wave ring pulse
            person.waveRings.forEach((wr, ri) => {
                const s = 1 + 0.4 * Math.sin(t * 2.5 - ri * 0.6 + pi);
                wr.scale.set(s, s, 1);
                wr.material.opacity = Math.max(0, 0.15 - ri * 0.04) * (0.6 + 0.4 * Math.cos(t * 2.5 - ri * 0.6));
            });
        });

        // ── Update RSSI and DoA lines (when DoA visible) ──
        if (currentMode === "doa" || currentMode === "both") {
            deviceObjects.forEach((dev, i) => {
                const worldPos = new THREE.Vector3();
                dev.devGroup.getWorldPosition(worldPos);
                dev._worldPos = worldPos;
                dev.rssi = -35 - 15 * (Math.abs(worldPos.x) + Math.abs(worldPos.z)) / (ROOM.width / 2 + ROOM.depth / 2) + 2 * Math.sin(t + i);
            });

            doaLines.forEach(({ line, antIdx, devIdx }) => {
                const positions = line.geometry.attributes.position.array;
                const wp = deviceObjects[devIdx]._worldPos;
                if (wp) {
                    positions[3] = wp.x;
                    positions[4] = wp.y;
                    positions[5] = wp.z;
                    line.geometry.attributes.position.needsUpdate = true;
                }
            });

            doaRings.forEach((ring, i) => {
                const wp = deviceObjects[i]._worldPos;
                if (wp) {
                    ring.position.x = wp.x;
                    ring.position.z = wp.z;
                }
                const uncertainty = 1 + 0.15 * Math.sin(t * 3 + i * 1.5);
                ring.scale.set(uncertainty, uncertainty, 1);
            });
        }

        // ── Animate antenna glow ──
        antennaObjects.forEach((ant, i) => {
            const pulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 4 + i * Math.PI / 2));
            ant.tip.material.emissiveIntensity = pulse;
            ant.ring.material.opacity = 0.15 + 0.2 * pulse;
            ant.ring.scale.set(1 + 0.1 * Math.sin(t * 3 + i), 1 + 0.1 * Math.sin(t * 3 + i), 1);
        });

        // ── Update CSI-specific effects ──
        if (currentMode === "csi" || currentMode === "both") {
            wifiAPObjects.forEach((o, i) => {
                if (o.led) {
                    o.led.material.opacity = 0.5 + 0.5 * Math.sin(t * 6 + i * 1.2);
                }
            });
            updateCSIChart(t);
        }

        // Side panel refresh every 30 frames
        if (frameCount % 30 === 0) {
            updateSidePanel();
            document.getElementById("fps-counter").textContent = Math.round(1 / Math.max(dt, 0.001)) + " FPS";
        }

        renderer.render(scene, camera);
    }

    // ═══════════════════ HELPERS ═══════════════════
    function makeTextSprite(text, opts = {}) {
        const canvas = document.createElement("canvas");
        const size = opts.size || 18;
        canvas.width = 256;
        canvas.height = 64;
        const ctx = canvas.getContext("2d");

        if (opts.bg) {
            ctx.fillStyle = opts.bg;
            const radius = 8;
            roundRect(ctx, 2, 2, canvas.width - 4, canvas.height - 4, radius);
            ctx.fill();
        }

        ctx.fillStyle = opts.color || "#ffffff";
        ctx.font = `bold ${size}px 'Segoe UI', sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, canvas.width / 2, canvas.height / 2);

        const tex = new THREE.CanvasTexture(canvas);
        tex.minFilter = THREE.LinearFilter;
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
        return new THREE.Sprite(mat);
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    function onResize() {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }

    // ═══════════════════ BOOT ═══════════════════
    init();
})();

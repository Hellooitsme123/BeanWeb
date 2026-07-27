function convertSheet() {
    const output = document.getElementById("output");
    const namefield = document.getElementById("name").value.trim();
    const formal = namefield;
    const name = formal.replaceAll(" ","").toLowerCase();
    const scaleattr = document.getElementById("scaling_stat").value.trim();
    const scale = document.getElementById("scaling").value.trim();
    const hp = document.getElementById("hp").value.trim();
    const cool = document.getElementById("cool").value.trim();
    const coolleft = document.getElementById("coolleft").value.trim();
    const ammo = document.getElementById("ammo").value.trim();
    const maxammo = document.getElementById("maxammo").value.trim();
    const uses = document.getElementById("uses").value.trim();
    const desc = document.getElementById("desc").value.trim();
    const advdesc = document.getElementById("advdesc").value.trim();
    const type = document.getElementById("type").value.trim();
    let subtypes = document.getElementById("subtypes").value.trim();
    subtypes = `"${subtypes.split(",").join(`","`)}"`;
    const stat = document.getElementById("stat").value.trim();
    const manause = document.getElementById("manause").value.trim();

    let result = [];
    let str = "";
    str += `${name}: {
        name: "${name}",
        formal: "${formal}",
        hp: ${hp},`
    if (scaleattr != "") {
        str += `
        ${scaleattr}: ${scale},`;
    }
    str += `
        manause: ${manause},
        cool: ${cool},
        coolleft: ${coolleft},`;
    if (ammo != "") {
        str += `
        ammo: ${ammo},
        maxammo: ${maxammo},`;
    } else {
        str += `
        uses: ${uses},`;
    }
    if (stat != "") {
        str += `
        stat: ${stat},`
    }
    str += `
        desc: "${desc}",
        advdesc: "${advdesc}",
        type: "${type.charAt(0).toUpperCase()+type.slice(1)}",
        img: "${name}.png",
        subtypes: [${subtypes}],
    },`;
    result.push(str);

    output.value = result.join(",\n");
}